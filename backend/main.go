package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math/rand"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/joho/godotenv"
)

// Audio info struct
type AudioData struct {
	Filename string `json:"filename"`
	URL      string `json:"url"`
}

// Status check result
type StatusItem struct {
	Name     string `json:"name"`
	URL      string `json:"url"`
	Up       bool   `json:"up"`
	Status   int    `json:"status"`
	LatencyMS int64 `json:"latencyMS"`
	Error    string `json:"error,omitempty"`
	CheckedAt string `json:"checkedAt"`
}

// checkURL performs an HTTP GET with a short timeout and returns the result
func checkURL(name, target string) StatusItem {
	result := StatusItem{Name: name, URL: target, CheckedAt: time.Now().UTC().Format(time.RFC3339)}

	client := &http.Client{Timeout: 5 * time.Second}
	start := time.Now()

	resp, err := client.Get(target)
	latency := time.Since(start).Milliseconds()
	result.LatencyMS = latency

	if err != nil {
		result.Error = err.Error()
		return result
	}
	defer resp.Body.Close()

	result.Status = resp.StatusCode
	result.Up = resp.StatusCode >= 200 && resp.StatusCode < 400
	return result
}

// ---------------------------------------------------------------------------
// ListenBrainz
// ---------------------------------------------------------------------------

const listenBrainzAPI = "https://api.listenbrainz.org/1"

type lbListen struct {
	ListenedAt    int64 `json:"listened_at"`
	TrackMetadata struct {
		ArtistName  string `json:"artist_name"`
		ReleaseName string `json:"release_name"`
		TrackName   string `json:"track_name"`
		MBIDMapping struct {
			ArtistMBIDs     []string `json:"artist_mbids"`
			Artists         []struct {
				ArtistCreditName string `json:"artist_credit_name"`
				ArtistMBID       string `json:"artist_mbid"`
				JoinPhrase       string `json:"join_phrase"`
			} `json:"artists"`
			CAAID          int64  `json:"caa_id"`
			CAAReleaseMBID string `json:"caa_release_mbid"`
			RecordingMBID  string `json:"recording_mbid"`
			ReleaseGroupMBID string `json:"release_group_mbid"`
			ReleaseMBID    string `json:"release_mbid"`
			RecordingName  string `json:"recording_name"`
		} `json:"mbid_mapping"`
	} `json:"track_metadata"`
}

type MusicUser struct {
	Name        string `json:"name"`
	URL         string `json:"url"`
	ListenCount int    `json:"listenCount"`
}

type MusicStats struct {
	Scrobbles int `json:"scrobbles"`
	Artists   int `json:"artists"`
	Albums    int `json:"albums"`
	Tracks    int `json:"tracks"`
}

type MusicArtist struct {
	Name       string `json:"name"`
	Playcount  int    `json:"playcount"`
	URL        string `json:"url,omitempty"`
	lastPlayed int64
}

type MusicTrack struct {
	Name       string `json:"name"`
	Artist     string `json:"artist"`
	Album      string `json:"album,omitempty"`
	Playcount  int    `json:"playcount"`
	URL        string `json:"url,omitempty"`
	lastPlayed int64
}

type MusicAlbum struct {
	Name       string `json:"name"`
	Artist     string `json:"artist"`
	Playcount  int    `json:"playcount"`
	URL        string `json:"url,omitempty"`
	AlbumArt   string `json:"albumArt,omitempty"`
	lastPlayed int64
}

type MusicRecent struct {
	Name       string `json:"name"`
	Artist     string `json:"artist"`
	Album      string `json:"album,omitempty"`
	URL        string `json:"url,omitempty"`
	AlbumArt   string `json:"albumArt,omitempty"`
	PlayedAt   int64  `json:"playedAt,omitempty"`
	NowPlaying bool   `json:"nowPlaying"`
}

type MusicResponse struct {
	User        MusicUser     `json:"user"`
	Range       string        `json:"range"`
	RangeLabel  string        `json:"rangeLabel"`
	GeneratedAt string        `json:"generatedAt"`
	Stats       MusicStats    `json:"stats"`
	TopArtists  []MusicArtist `json:"topArtists"`
	TopTracks   []MusicTrack  `json:"topTracks"`
	TopAlbums   []MusicAlbum  `json:"topAlbums"`
	Recent      *MusicRecent  `json:"recent,omitempty"`
}

var errListenBrainzNoContent = errors.New("ListenBrainz returned no content")

// listenBrainzGet fetches a ListenBrainz endpoint. The API asks clients to send
// a descriptive User-Agent and can answer 204 when there is nothing to return.
// One retry covers the occasional 429/5xx without making failures noticeably slow.
func listenBrainzGet(path string, out interface{}) error {
	var lastErr error
	for attempt := 0; attempt < 2; attempt++ {
		if attempt > 0 {
			time.Sleep(300 * time.Millisecond)
		}
		lastErr = listenBrainzGetOnce(path, out)
		if lastErr == nil || errors.Is(lastErr, errListenBrainzNoContent) {
			return lastErr
		}
	}
	return lastErr
}

func listenBrainzGetOnce(path string, out interface{}) error {
	req, err := http.NewRequest("GET", listenBrainzAPI+path, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "pxndey-portfolio/1.0 (+https://pxndey.com)")
	req.Header.Set("Accept", "application/json")

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNoContent {
		return errListenBrainzNoContent
	}
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 256))
		return fmt.Errorf("ListenBrainz responded %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}

	return json.NewDecoder(resp.Body).Decode(out)
}

func fetchListenCount(user string) (int, error) {
	var resp struct {
		Payload struct {
			Count int `json:"count"`
		} `json:"payload"`
	}
	if err := listenBrainzGet("/user/"+url.PathEscape(user)+"/listen-count", &resp); err != nil {
		return 0, err
	}
	return resp.Payload.Count, nil
}

func fetchNowPlaying(user string) (*lbListen, error) {
	var resp struct {
		Payload struct {
			Listens []lbListen `json:"listens"`
		} `json:"payload"`
	}
	if err := listenBrainzGet("/user/"+url.PathEscape(user)+"/playing-now", &resp); err != nil {
		return nil, err
	}
	if len(resp.Payload.Listens) == 0 {
		return nil, nil
	}
	return &resp.Payload.Listens[0], nil
}

func fetchRecentListen(user string) (*lbListen, error) {
	var resp struct {
		Payload struct {
			Listens []lbListen `json:"listens"`
		} `json:"payload"`
	}
	if err := listenBrainzGet("/user/"+url.PathEscape(user)+"/listens?count=1", &resp); err != nil {
		return nil, err
	}
	if len(resp.Payload.Listens) == 0 {
		return nil, nil
	}
	return &resp.Payload.Listens[0], nil
}

// fetchListensSince pages backwards through the public listen feed until it
// reaches minTS. The endpoint caps each page at 1000 listens.
func fetchListensSince(user string, minTS int64) ([]lbListen, error) {
	var all []lbListen
	maxTS := int64(0)

	for page := 0; page < 10; page++ {
		target := "/user/" + url.PathEscape(user) + "/listens?count=1000"
		if minTS > 0 {
			target += fmt.Sprintf("&min_ts=%d", minTS)
		}
		if maxTS > 0 {
			target += fmt.Sprintf("&max_ts=%d", maxTS)
		}

		var resp struct {
			Payload struct {
				Listens []lbListen `json:"listens"`
			} `json:"payload"`
		}
		if err := listenBrainzGet(target, &resp); err != nil {
			return nil, err
		}

		batch := resp.Payload.Listens
		if len(batch) == 0 {
			break
		}
		all = append(all, batch...)

		oldest := batch[len(batch)-1].ListenedAt
		if len(batch) < 1000 || oldest <= minTS {
			break
		}
		maxTS = oldest - 1
	}

	return all, nil
}

func musicBrainzURL(entity, mbid string) string {
	if mbid == "" {
		return ""
	}
	return "https://musicbrainz.org/" + entity + "/" + mbid
}

func listenAlbumArt(listen lbListen) string {
	mbid := listen.TrackMetadata.MBIDMapping.CAAReleaseMBID
	if mbid == "" {
		mbid = listen.TrackMetadata.MBIDMapping.ReleaseMBID
	}
	if mbid == "" {
		return ""
	}
	return "https://coverartarchive.org/release/" + mbid + "/front-250"
}

func recentFromListen(user string, listen lbListen, nowPlaying bool) *MusicRecent {
	metadata := listen.TrackMetadata
	recent := &MusicRecent{
		Name:       metadata.TrackName,
		Artist:     metadata.ArtistName,
		Album:      metadata.ReleaseName,
		AlbumArt:   listenAlbumArt(listen),
		PlayedAt:   listen.ListenedAt,
		NowPlaying: nowPlaying,
	}
	recent.URL = musicBrainzURL("recording", metadata.MBIDMapping.RecordingMBID)
	if recent.URL == "" {
		recent.URL = "https://listenbrainz.org/user/" + url.PathEscape(user) + "/"
	}
	return recent
}

type artistTally struct {
	name       string
	playcount  int
	url        string
	lastPlayed int64
}

type trackTally struct {
	name       string
	artist     string
	album      string
	playcount  int
	url        string
	lastPlayed int64
}

type albumTally struct {
	name       string
	artist     string
	playcount  int
	url        string
	albumArt   string
	lastPlayed int64
}

func buildMusicResponse(user string, total int, nowPlaying, recent *lbListen, listens []lbListen) MusicResponse {
	artists := map[string]*artistTally{}
	tracks := map[string]*trackTally{}
	albums := map[string]*albumTally{}

	for _, listen := range listens {
		metadata := listen.TrackMetadata
		artistName := metadata.ArtistName
		artistKey := strings.ToLower(artistName)
		if artistName == "" {
			continue
		}

		artist := artists[artistKey]
		if artist == nil {
			artist = &artistTally{name: artistName}
			if len(metadata.MBIDMapping.Artists) > 0 {
				artist.url = musicBrainzURL("artist", metadata.MBIDMapping.Artists[0].ArtistMBID)
			} else if len(metadata.MBIDMapping.ArtistMBIDs) > 0 {
				artist.url = musicBrainzURL("artist", metadata.MBIDMapping.ArtistMBIDs[0])
			}
			artists[artistKey] = artist
		}
		artist.playcount++
		if listen.ListenedAt > artist.lastPlayed {
			artist.lastPlayed = listen.ListenedAt
		}

		trackKey := metadata.MBIDMapping.RecordingMBID
		if trackKey == "" {
			trackKey = artistKey + "\x00" + strings.ToLower(metadata.TrackName)
		}
		track := tracks[trackKey]
		if track == nil {
			track = &trackTally{
				name:   metadata.TrackName,
				artist: artistName,
				album:  metadata.ReleaseName,
				url:    musicBrainzURL("recording", metadata.MBIDMapping.RecordingMBID),
			}
			tracks[trackKey] = track
		}
		track.playcount++
		if listen.ListenedAt > track.lastPlayed {
			track.lastPlayed = listen.ListenedAt
		}

		albumKey := metadata.MBIDMapping.ReleaseMBID
		if albumKey == "" {
			albumKey = artistKey + "\x00" + strings.ToLower(metadata.ReleaseName)
		}
		album := albums[albumKey]
		if album == nil {
			album = &albumTally{
				name:     metadata.ReleaseName,
				artist:   artistName,
				url:      musicBrainzURL("release", metadata.MBIDMapping.ReleaseMBID),
				albumArt: listenAlbumArt(listen),
			}
			albums[albumKey] = album
		}
		album.playcount++
		if listen.ListenedAt > album.lastPlayed {
			album.lastPlayed = listen.ListenedAt
		}
	}

	topArtists := make([]MusicArtist, 0, len(artists))
	for _, artist := range artists {
		topArtists = append(topArtists, MusicArtist{
			Name: artist.name, Playcount: artist.playcount, URL: artist.url,
			lastPlayed: artist.lastPlayed,
		})
	}
	sort.Slice(topArtists, func(i, j int) bool {
		if topArtists[i].Playcount == topArtists[j].Playcount {
			if topArtists[i].lastPlayed == topArtists[j].lastPlayed {
				return topArtists[i].Name < topArtists[j].Name
			}
			return topArtists[i].lastPlayed > topArtists[j].lastPlayed
		}
		return topArtists[i].Playcount > topArtists[j].Playcount
	})

	topTracks := make([]MusicTrack, 0, len(tracks))
	for _, track := range tracks {
		topTracks = append(topTracks, MusicTrack{
			Name: track.name, Artist: track.artist, Album: track.album,
			Playcount: track.playcount, URL: track.url,
			lastPlayed: track.lastPlayed,
		})
	}
	sort.Slice(topTracks, func(i, j int) bool {
		if topTracks[i].Playcount == topTracks[j].Playcount {
			if topTracks[i].lastPlayed == topTracks[j].lastPlayed {
				if topTracks[i].Name == topTracks[j].Name {
					return topTracks[i].Artist < topTracks[j].Artist
				}
				return topTracks[i].Name < topTracks[j].Name
			}
			return topTracks[i].lastPlayed > topTracks[j].lastPlayed
		}
		return topTracks[i].Playcount > topTracks[j].Playcount
	})

	topAlbums := make([]MusicAlbum, 0, len(albums))
	for _, album := range albums {
		topAlbums = append(topAlbums, MusicAlbum{
			Name: album.name, Artist: album.artist, Playcount: album.playcount,
			URL: album.url, AlbumArt: album.albumArt,
			lastPlayed: album.lastPlayed,
		})
	}
	sort.Slice(topAlbums, func(i, j int) bool {
		if topAlbums[i].Playcount == topAlbums[j].Playcount {
			if topAlbums[i].lastPlayed == topAlbums[j].lastPlayed {
				return topAlbums[i].Name < topAlbums[j].Name
			}
			return topAlbums[i].lastPlayed > topAlbums[j].lastPlayed
		}
		return topAlbums[i].Playcount > topAlbums[j].Playcount
	})

	if len(topArtists) > 10 {
		topArtists = topArtists[:10]
	}
	if len(topTracks) > 10 {
		topTracks = topTracks[:10]
	}
	if len(topAlbums) > 10 {
		topAlbums = topAlbums[:10]
	}

	response := MusicResponse{
		User: MusicUser{
			Name:        user,
			URL:         "https://listenbrainz.org/user/" + url.PathEscape(user) + "/",
			ListenCount: total,
		},
		Range:       "week",
		RangeLabel:  "Last 7 days",
		GeneratedAt: time.Now().UTC().Format(time.RFC3339),
		Stats: MusicStats{
			Scrobbles: len(listens),
			Artists:   len(artists),
			Albums:    len(albums),
			Tracks:    len(tracks),
		},
		TopArtists: topArtists,
		TopTracks:  topTracks,
		TopAlbums:  topAlbums,
	}

	if nowPlaying != nil {
		response.Recent = recentFromListen(user, *nowPlaying, true)
	} else if recent != nil {
		response.Recent = recentFromListen(user, *recent, false)
	}

	return response
}


type loggingResponseWriter struct {
	http.ResponseWriter
	statusCode int
}

func (lrw *loggingResponseWriter) WriteHeader(code int) {
	lrw.statusCode = code
	lrw.ResponseWriter.WriteHeader(code)
}

// loggingMiddleware logs all HTTP requests with method, path, status, and duration
func loggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		lrw := &loggingResponseWriter{ResponseWriter: w, statusCode: http.StatusOK}
		next.ServeHTTP(lrw, r)
		duration := time.Since(start)
		log.Printf("[%s] %s %s - %d - %v", r.Method, r.URL.Path, r.RemoteAddr, lrw.statusCode, duration)
	})
}

// CORS middleware to enable cross-origin requests from frontend
func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

		// Handle preflight requests
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}

		next.ServeHTTP(w, r)
	})
}

// The music page fans out to several ListenBrainz endpoints, so keep a short
// cache instead of hitting them on every page view.
const musicCacheTTL = 60 * time.Second

var musicCache struct {
	mu      sync.Mutex
	data    *MusicResponse
	expires time.Time
}

func writeJSON(w http.ResponseWriter, value interface{}) {
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("Failed to encode JSON response: %v", err)
	}
}

func main() {
	// Load environment variables from .env file
	if err := godotenv.Load(); err != nil {
		log.Println("Warning: .env file not found, using environment variables")
	}

	// Get configuration from environment
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	listenbrainzUsername := os.Getenv("LISTENBRAINZ_USERNAME")
	if listenbrainzUsername == "" {
		listenbrainzUsername = "pxndey"
	}

	// Route 1: /audio - return JSON with filename and URL
	http.HandleFunc("/audio", func(w http.ResponseWriter, r *http.Request) {
		log.Printf("Fetching random audio file")
		audioDir := "audio"

		// Read all files from audio directory
		files, err := os.ReadDir(audioDir)
		if err != nil {
			http.Error(w, "Failed to read audio directory", 500)
			return
		}

		// Filter for .mp3 files
		var mp3Files []string
		for _, file := range files {
			if !file.IsDir() && strings.HasSuffix(strings.ToLower(file.Name()), ".mp3") {
				mp3Files = append(mp3Files, file.Name())
			}
		}

		if len(mp3Files) == 0 {
			http.Error(w, "No audio files found", 404)
			return
		}

		// Pick a random song
		rand.Seed(time.Now().UnixNano())
		randomIndex := rand.Intn(len(mp3Files))
		audioFile := mp3Files[randomIndex]

		// JSON response
		data := AudioData{
			Filename: audioFile,
			URL:      "/audio/file?filename=" + url.QueryEscape(audioFile),
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(data)
	})

	// Route 2: /audio/file - stream the audio file
	http.HandleFunc("/audio/file", func(w http.ResponseWriter, r *http.Request) {
		filename := r.URL.Query().Get("filename")
		if filename == "" {
			http.Error(w, "Missing filename parameter", 400)
			return
		}

		// Sanitize filename to prevent directory traversal
		filename = filepath.Base(filename)
		if !strings.HasSuffix(strings.ToLower(filename), ".mp3") {
			http.Error(w, "Invalid file type", 400)
			return
		}

		audioPath := filepath.Join("audio", filename)

		// Check if file exists
		if _, err := os.Stat(audioPath); os.IsNotExist(err) {
			http.Error(w, "Audio file not found", 404)
			return
		}

		// Set proper content type for audio
		w.Header().Set("Content-Type", "audio/mpeg")
		http.ServeFile(w, r, audioPath)
	})

	// Route 3: /music - aggregated ListenBrainz data
	http.HandleFunc("/music", func(w http.ResponseWriter, r *http.Request) {
		musicCache.mu.Lock()
		if musicCache.data != nil && time.Now().Before(musicCache.expires) {
			cached := musicCache.data
			musicCache.mu.Unlock()
			writeJSON(w, cached)
			return
		}
		musicCache.mu.Unlock()

		log.Printf("Fetching ListenBrainz music data for user: %s", listenbrainzUsername)

		// Weekly top artists/tracks are aggregated from the public listen feed.
		// ListenBrainz's per-user statistics endpoints currently answer 204.
		weekStart := time.Now().AddDate(0, 0, -7).Unix()

		var (
			total      int
			nowPlaying *lbListen
			recent     *lbListen
			listens    []lbListen
			countErr   error
			weekErr    error
		)

		var wg sync.WaitGroup
		wg.Add(2)
		go func() {
			defer wg.Done()
			total, countErr = fetchListenCount(listenbrainzUsername)
		}()
		go func() {
			defer wg.Done()
			listens, weekErr = fetchListensSince(listenbrainzUsername, weekStart)
		}()

		// Optional: a failure here just means there is no now-playing card.
		nowPlaying, _ = fetchNowPlaying(listenbrainzUsername)
		wg.Wait()

		if countErr != nil {
			log.Printf("ListenBrainz listen count failed: %v", countErr)
			http.Error(w, "Failed to fetch listen count: "+countErr.Error(), http.StatusBadGateway)
			return
		}
		if weekErr != nil {
			log.Printf("ListenBrainz listen feed failed: %v", weekErr)
			http.Error(w, "Failed to fetch listens: "+weekErr.Error(), http.StatusBadGateway)
			return
		}

		// Reuse the newest listen from the window instead of making another call,
		// and only fall back to the count=1 endpoint when the window is empty.
		if nowPlaying == nil {
			if len(listens) > 0 {
				recent = &listens[0]
			} else {
				recent, _ = fetchRecentListen(listenbrainzUsername)
			}
		}

		response := buildMusicResponse(listenbrainzUsername, total, nowPlaying, recent, listens)

		musicCache.mu.Lock()
		musicCache.data = &response
		musicCache.expires = time.Now().Add(musicCacheTTL)
		musicCache.mu.Unlock()

		writeJSON(w, response)
	})

	// Route 4: /status - check liveness of monitored services
	http.HandleFunc("/status", func(w http.ResponseWriter, r *http.Request) {
		targets := r.URL.Query().Get("url")
		log.Printf("Checking status for targets: %s", targets)
		if targets == "" {
			http.Error(w, "Missing 'url' query param (comma-separated urls=name|url)", 400)
			return
		}

		// Parse "name|url,name|url"
		pairs := strings.Split(targets, ",")
		results := make([]StatusItem, len(pairs))
		var wg sync.WaitGroup

		for i, pair := range pairs {
			pair = strings.TrimSpace(pair)
			if pair == "" {
				continue
			}
			parts := strings.SplitN(pair, "|", 2)
			name := parts[0]
			target := parts[0]
			if len(parts) == 2 {
				name = parts[0]
				target = parts[1]
			}

			// The frontend URL-encodes each field; undo it here.
			if decoded, err := url.QueryUnescape(name); err == nil {
				name = decoded
			}
			if decoded, err := url.QueryUnescape(target); err == nil {
				target = decoded
			}

			wg.Add(1)
			go func(i int, name, target string) {
				defer wg.Done()
				results[i] = checkURL(name, target)
			}(i, name, target)
		}

		wg.Wait()

		// Drop empty entries from blank pairs
		filtered := results[:0]
		for _, res := range results {
			if res.URL != "" {
				filtered = append(filtered, res)
			}
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"checkedAt": time.Now().UTC().Format(time.RFC3339),
			"services":  results,
		})
	})

	fmt.Printf("Server running on http://localhost:%s\n", port)
	log.Fatal(http.ListenAndServe(":"+port, loggingMiddleware(corsMiddleware(http.DefaultServeMux))))
}
