package main

import (
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestLastFmCacheHit(t *testing.T) {
	cache := newLastFmCache()
	var loads int32
	load := func() (map[string]interface{}, error) {
		atomic.AddInt32(&loads, 1)
		return map[string]interface{}{"ok": true}, nil
	}

	first, fresh, err := cache.getOrLoad("hit", time.Minute, time.Hour, load)
	if err != nil || !fresh || first["ok"] != true {
		t.Fatalf("first load = %v, fresh=%v, err=%v", first, fresh, err)
	}

	second, fresh, err := cache.getOrLoad("hit", time.Minute, time.Hour, load)
	if err != nil || !fresh || second["ok"] != true {
		t.Fatalf("second load = %v, fresh=%v, err=%v", second, fresh, err)
	}
	if got := atomic.LoadInt32(&loads); got != 1 {
		t.Fatalf("loader called %d times, want 1", got)
	}
}

func TestLastFmCacheServesStaleOnError(t *testing.T) {
	cache := newLastFmCache()
	_, _, err := cache.getOrLoad("stale", 10*time.Millisecond, time.Hour, func() (map[string]interface{}, error) {
		return map[string]interface{}{"v": 1}, nil
	})
	if err != nil {
		t.Fatal(err)
	}

	time.Sleep(20 * time.Millisecond)

	value, fresh, err := cache.getOrLoad("stale", 10*time.Millisecond, time.Hour, func() (map[string]interface{}, error) {
		return nil, fmt.Errorf("last.fm down")
	})
	if err != nil {
		t.Fatalf("expected stale value, got error %v", err)
	}
	if fresh {
		t.Fatal("stale value reported as fresh")
	}
	if value["v"] != 1 {
		t.Fatalf("stale value = %v, want v=1", value)
	}
}

func TestLastFmCacheStaleWindowExpires(t *testing.T) {
	cache := newLastFmCache()
	_, _, err := cache.getOrLoad("expired", 5*time.Millisecond, 10*time.Millisecond, func() (map[string]interface{}, error) {
		return map[string]interface{}{"v": 1}, nil
	})
	if err != nil {
		t.Fatal(err)
	}

	time.Sleep(25 * time.Millisecond)

	_, _, err = cache.getOrLoad("expired", 5*time.Millisecond, 10*time.Millisecond, func() (map[string]interface{}, error) {
		return nil, fmt.Errorf("last.fm down")
	})
	if err == nil {
		t.Fatal("expected an error after the stale window expired")
	}
}

func TestLastFmCacheCoalescesConcurrentMisses(t *testing.T) {
	cache := newLastFmCache()
	var loads int32

	var wg sync.WaitGroup
	for i := 0; i < 10; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			value, fresh, err := cache.getOrLoad("singleflight", time.Minute, time.Hour, func() (map[string]interface{}, error) {
				atomic.AddInt32(&loads, 1)
				time.Sleep(30 * time.Millisecond)
				return map[string]interface{}{"ok": true}, nil
			})
			if err != nil || !fresh || value["ok"] != true {
				t.Errorf("load = %v, fresh=%v, err=%v", value, fresh, err)
			}
		}()
	}
	wg.Wait()

	if got := atomic.LoadInt32(&loads); got != 1 {
		t.Fatalf("loader called %d times, want 1", got)
	}
}

func TestWithoutNowPlaying(t *testing.T) {
	original := map[string]interface{}{
		"recenttracks": map[string]interface{}{
			"track": []interface{}{
				map[string]interface{}{
					"name":  "Song",
					"@attr": map[string]interface{}{"nowplaying": "true"},
				},
			},
		},
	}

	copied := withoutNowPlaying(original)

	copiedTrack := copied["recenttracks"].(map[string]interface{})["track"].([]interface{})[0].(map[string]interface{})
	if _, ok := copiedTrack["@attr"]; ok {
		t.Fatal("copy still has the now-playing flag")
	}

	originalTrack := original["recenttracks"].(map[string]interface{})["track"].([]interface{})[0].(map[string]interface{})
	if _, ok := originalTrack["@attr"]; !ok {
		t.Fatal("withoutNowPlaying mutated the cached original")
	}
}
