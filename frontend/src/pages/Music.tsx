import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { FiDisc } from 'react-icons/fi'
import './Music.css'

interface Artist {
  name: string
  playcount: number
  url?: string
}

interface Track {
  name: string
  artist: string
  album?: string
  playcount: number
  url?: string
}

interface Album {
  name: string
  artist: string
  playcount: number
  url?: string
  albumArt?: string
}

interface RecentTrack {
  name: string
  artist: string
  album?: string
  url?: string
  albumArt?: string
  playedAt?: number
  nowPlaying: boolean
}

interface MusicData {
  user: {
    name: string
    url: string
    listenCount: number
  }
  range: string
  rangeLabel: string
  generatedAt: string
  stats: {
    scrobbles: number
    artists: number
    albums: number
    tracks: number
  }
  topArtists: Artist[]
  topTracks: Track[]
  topAlbums: Album[]
  recent?: RecentTrack
}

interface ArtistChartPoint {
  fullName: string
  playcount: number
}

function ArtistTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload: ArtistChartPoint }>
}) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{point.fullName}</div>
      <div className="chart-tooltip-value">
        {point.playcount.toLocaleString()} {point.playcount === 1 ? 'play' : 'plays'}
      </div>
    </div>
  )
}

function MusicHero({ href }: { href?: string }) {
  return (
    <>
      <p className="page-eyebrow">On repeat</p>
      <h1>
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="music-title-link">
            Music
          </a>
        ) : (
          'Music'
        )}
      </h1>
      <p className="page-desc">
        What I've been playing. Scrobbles, top artists, and whatever is on right now.
      </p>
    </>
  )
}

function formatDateET(seconds: number) {
  return new Date(seconds * 1000).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

function Music() {
  const [data, setData] = useState<MusicData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [albumArtFailed, setAlbumArtFailed] = useState(false)

  useEffect(() => {
    fetchMusicData()
  }, [])

  useEffect(() => {
    setAlbumArtFailed(false)
  }, [data?.recent?.albumArt])

  const fetchMusicData = async () => {
    try {
      const response = await fetch('/api/music')
      if (!response.ok) {
        const message = (await response.text()).trim()
        throw new Error(message || `Request failed with status ${response.status}`)
      }
      const jsonData: MusicData = await response.json()
      if (!jsonData?.user || !Array.isArray(jsonData.topArtists)) {
        throw new Error('ListenBrainz returned an unexpected response')
      }
      setData(jsonData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load music data')
      console.error('Error fetching music data:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="music-container">
        <MusicHero />
        <p className="music-status">Loading listens…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="music-container">
        <MusicHero />
        <p className="music-status">Could not load ListenBrainz: {error}</p>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="music-container">
        <MusicHero />
        <p className="music-status">No listen data yet.</p>
      </div>
    )
  }

  const { user, stats, rangeLabel, recent } = data
  const artists = data.topArtists
  const tracks = data.topTracks
  const isNowPlaying = recent?.nowPlaying ?? false

  const artistChartData = artists.slice(0, 10).map((artist) => ({
    name: artist.name.length > 15 ? `${artist.name.substring(0, 15)}...` : artist.name,
    fullName: artist.name,
    playcount: artist.playcount,
  }))

  const showAlbumArt = Boolean(recent?.albumArt) && !albumArtFailed

  return (
    <div className="music-container">
      <MusicHero href={user.url} />

      {/* Stats Row */}
      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-value">{user.listenCount.toLocaleString()}</div>
          <div className="stat-label">Scrobbles</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.scrobbles.toLocaleString()}</div>
          <div className="stat-label">Last 7 days</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.artists.toLocaleString()}</div>
          <div className="stat-label">Artists · 7d</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.tracks.toLocaleString()}</div>
          <div className="stat-label">Tracks · 7d</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="charts-row">
        <div className="chart-container">
          <h2>Top Artists · {rangeLabel}</h2>
          {artists.length ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={artistChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="name" hide />
                <YAxis stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)' }} />
                <Tooltip
                  cursor={{ fill: 'var(--accent-muted)' }}
                  content={<ArtistTooltip />}
                />
                <Bar dataKey="playcount" fill="var(--accent-color)" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="music-status">No listens in the last 7 days.</p>
          )}
        </div>

        <div className="chart-container">
          <div className="chart-header">
            <h2>{isNowPlaying ? 'Now Playing' : 'Last Played'}</h2>
            {isNowPlaying && (
              <div className="equalizer" aria-hidden="true">
                <span style={{ animationDelay: '0ms' }} />
                <span style={{ animationDelay: '150ms' }} />
                <span style={{ animationDelay: '300ms' }} />
                <span style={{ animationDelay: '450ms' }} />
              </div>
            )}
          </div>
          {recent && (
            <div className="now-playing-container">
              <a
                href={recent.url || user.url}
                target="_blank"
                rel="noopener noreferrer"
                className="album-art-link"
              >
                {showAlbumArt ? (
                  <>
                    <img
                      src={recent.albumArt}
                      alt=""
                      aria-hidden="true"
                      className="album-image-reflection"
                    />
                    <img
                      src={recent.albumArt}
                      alt={recent.name}
                      className="album-image"
                      onError={() => setAlbumArtFailed(true)}
                    />
                  </>
                ) : (
                  <div className="album-art-fallback">
                    <FiDisc aria-hidden="true" />
                  </div>
                )}
              </a>
              <div className="track-details">
                <a
                  href={recent.url || user.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="track-detail-link"
                >
                  {recent.name}
                </a>
                <div className="track-detail-artist">{recent.artist}</div>
                {recent.album && <div className="track-detail-album">{recent.album}</div>}
                <div className="track-detail-date">
                  {isNowPlaying
                    ? 'scrobbling now'
                    : recent.playedAt
                      ? formatDateET(recent.playedAt)
                      : ''}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top Tracks Row */}
      <h2 className="top-tracks-header">Top Tracks · {rangeLabel}</h2>
      <div className="tracks-row">
        <div className="tracks-column">
          {tracks.slice(0, 5).map((track, index) => (
            <div key={`${track.name}-${track.artist}-${index}`} className="track-item">
              <div className="track-rank">#{index + 1}</div>
              <div className="track-info">
                <a
                  href={track.url || user.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="track-name"
                >
                  {track.name}
                </a>
                <div className="track-artist">{track.artist}</div>
              </div>
              <div className="track-playcount">
                {track.playcount.toLocaleString()} {track.playcount === 1 ? 'play' : 'plays'}
              </div>
            </div>
          ))}
        </div>

        <div className="tracks-column">
          {tracks.slice(5, 10).map((track, index) => (
            <div key={`${track.name}-${track.artist}-${index}`} className="track-item">
              <div className="track-rank">#{index + 6}</div>
              <div className="track-info">
                <a
                  href={track.url || user.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="track-name"
                >
                  {track.name}
                </a>
                <div className="track-artist">{track.artist}</div>
              </div>
              <div className="track-playcount">
                {track.playcount.toLocaleString()} {track.playcount === 1 ? 'play' : 'plays'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default Music
