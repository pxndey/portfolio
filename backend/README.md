# Minimal Go Backend Service

A lightweight HTTP API that acts as a secure intermediary between the frontend and external resources.

## Features

- **Music Dashboard Aggregation**: Turns ListenBrainz's public listen feed into one payload: total scrobbles, now playing, last played, and top artists/tracks/albums for the last 7 days
- **ListenBrainz Integration**: No API key needed; reads the public `pxndey` profile
- **Audio Streaming**: Serves audio file metadata and streams audio files
- **Environment-Based Configuration**: Username and port configured via `.env`
- **CORS Enabled**: Cross-Origin Resource Sharing configured for frontend access
- **Minimal Dependencies**: Uses only Go's standard library and godotenv for .env support

## Setup

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. Edit `.env` and set your username:
```env
LISTENBRAINZ_USERNAME=pxndey
PORT=8080
```

3. Install dependencies:
```bash
go mod download
```

4. Run the server:
```bash
go run main.go
```

## API Endpoints

### GET /music
Aggregates ListenBrainz data into a single response for the music dashboard.

**Fetches**:
- Total listen count (`/user/{user}/listen-count`)
- Now playing (`/user/{user}/playing-now`)
- Most recent listen (`/user/{user}/listens?count=1`)
- Public listens from the last 7 days (paginated, up to 10k)

**Computes**:
- Unique artists, albums, and tracks in the window
- Top 10 artists, tracks, and albums by play count

ListenBrainz's per-user statistics endpoints (`/stats/user/{user}/...`) currently return
`204 No Content` for every user, so the weekly charts are aggregated directly from the
listen feed instead of relying on them.

The response is cached in memory for 60 seconds.

**Response** (abridged):
```json
{
  "user": { "name": "pxndey", "url": "https://listenbrainz.org/user/pxndey/", "listenCount": 79576 },
  "range": "week",
  "rangeLabel": "Last 7 days",
  "stats": { "scrobbles": 42, "artists": 12, "albums": 18, "tracks": 30 },
  "topArtists": [{ "name": "…", "playcount": 4, "url": "https://musicbrainz.org/artist/…" }],
  "topTracks": [{ "name": "…", "artist": "…", "album": "…", "playcount": 3, "url": "…" }],
  "topAlbums": [{ "name": "…", "artist": "…", "playcount": 3, "url": "…", "albumArt": "…" }],
  "recent": { "name": "…", "artist": "…", "album": "…", "url": "…", "albumArt": "…", "playedAt": 1795887000, "nowPlaying": false }
}
```

### GET /audio
Returns JSON containing audio file metadata.

**Response**:
```json
{
  "filename": "Tame Impala - My Old Ways.mp3",
  "url": "/audio/file"
}
```

### GET /audio/file
Streams the audio file.

**Response**: Audio file stream with `Content-Type: audio/mpeg`

### GET /status
Checks liveness of the comma-separated `name|url` targets in the `url` query parameter.

## Project Structure

```
backend/
├── main.go           # Main server code
├── go.mod            # Go module definition
├── .env              # Environment variables (gitignored)
├── .env.example      # Example environment configuration
└── audio/            # Audio files directory
```

## Notes

- No ListenBrainz token or API key is required; the profile's listens are public
- Album art is resolved through the Cover Art Archive using MusicBrainz release IDs
- The design is intentionally minimal and functional
