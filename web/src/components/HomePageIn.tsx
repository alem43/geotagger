import { useState, useEffect, useRef } from 'react'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { lazy, Suspense } from 'react'
import placeholderImage from '../images/placeholder-image.png'

const Map = lazy(() => import('@/components/Map'))

interface Geotag {
  id: string
  imageUrl: string
  createdAt: number
  mine: boolean
  guessed: boolean
}

const WORLD_CENTER: [number, number] = [20, 0]

function useWindowWidth() {
  const [width, setWidth] = useState(() =>
    typeof window === 'undefined' ? 1280 : window.innerWidth,
  )

  useEffect(() => {
    const handleResize = () => setWidth(window.innerWidth)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return width
}

async function errorMessage(res: Response, fallback: string) {
  try {
    const body = await res.json()
    return typeof body?.error === 'string' ? body.error : fallback
  } catch {
    return fallback
  }
}

const HomePageIn = () => {
  const [recentUploads, setRecentUploads] = useState<Geotag[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [activeUploadId, setActiveUploadId] = useState<string | null>(null)
  const [markerPosition, setMarkerPosition] =
    useState<[number, number]>(WORLD_CENTER)

  const [locationAddress, setLocationAddress] = useState('')
  const [errorDistance, setErrorDistance] = useState('')
  const [guessError, setGuessError] = useState('')
  const [isGuessing, setIsGuessing] = useState(false)

  const activeUpload = recentUploads.find((u) => u.id === activeUploadId)

  const handleMarkerDragEnd = (newLat: number, newLng: number) => {
    setMarkerPosition([newLat, newLng])
  }

  const fetchAddress = async (lat: number, lng: number) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      )
      const data = await response.json()
      setLocationAddress(data.display_name || 'Address not found')
    } catch (err) {
      console.error('Error fetching address:', err)
      setLocationAddress('Error fetching address')
    }
  }

  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const distanceRef = useRef<HTMLInputElement>(null)

  const openModal = (uploadId: string) => {
    openerRef.current = document.activeElement as HTMLElement | null
    setActiveUploadId(uploadId)
    setMarkerPosition(WORLD_CENTER)
    setErrorDistance('')
    setLocationAddress('')
    setGuessError('')
  }

  const closeModal = () => {
    setActiveUploadId(null)
    setErrorDistance('')
    setLocationAddress('')
    setGuessError('')
    openerRef.current?.focus()
  }

  useEffect(() => {
    if (!activeUploadId) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModal()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return
      const items = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
      )
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (!dialogRef.current.contains(document.activeElement)) {
        e.preventDefault()
        first.focus()
        return
      }
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [activeUploadId])

  const handleGuess = async () => {
    if (!activeUploadId || isGuessing) return
    setIsGuessing(true)
    setGuessError('')
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/guesses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          geotagId: activeUploadId,
          lat: markerPosition[0],
          lng: markerPosition[1],
        }),
      })

      if (!response.ok) {
        setGuessError(await errorMessage(response, 'Guess failed. Try again.'))
        return
      }

      const data: { distanceMeters: number; lat: number; lng: number } =
        await response.json()
      setErrorDistance(`${data.distanceMeters} m`)
      requestAnimationFrame(() => distanceRef.current?.focus())
      setRecentUploads((list) =>
        list.map((u) =>
          u.id === activeUploadId ? { ...u, guessed: true } : u,
        ),
      )
      fetchTopGuesses()
      await fetchAddress(data.lat, data.lng)
    } catch (err) {
      console.error('Guess failed:', err)
      setGuessError('Network error. Try again.')
    } finally {
      setIsGuessing(false)
    }
  }

  const loadUploads = async (offset: number) => {
    const response = await fetch(
      `${import.meta.env.VITE_API_URL}/geotags/recent?offset=${offset}`,
      { credentials: 'include' },
    )
    if (!response.ok) throw new Error(String(response.status))
    const data: { items: Geotag[]; hasMore: boolean } = await response.json()
    setRecentUploads((list) =>
      offset === 0 ? data.items : [...list, ...data.items],
    )
    setHasMore(data.hasMore)
  }

  useEffect(() => {
    loadUploads(0)
      .catch((err) => {
        console.error('Error fetching uploads:', err)
        setError('Failed to load recent uploads')
      })
      .finally(() => setIsLoading(false))
  }, [])

  const loadMore = async () => {
    setIsLoadingMore(true)
    try {
      await loadUploads(recentUploads.length)
    } catch (err) {
      console.error('Error fetching uploads:', err)
    } finally {
      setIsLoadingMore(false)
    }
  }

  const [topGuesses, setTopGuesses] = useState<
    { id: string; distanceMeters: number; imageUrl: string }[]
  >([])

  const fetchTopGuesses = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/guesses/top3`, {
        credentials: 'include',
      })
      if (res.ok) setTopGuesses(await res.json())
    } catch (err) {
      console.error('Failed to load top guesses:', err)
    }
  }

  useEffect(() => {
    fetchTopGuesses()
  }, [])

  const width = useWindowWidth()

  return (
    <>
      <Header />
      <main>
        <div className="max-w-85.5 sm:max-w-155 lg:max-w-250 xl:max-w-325 mx-auto mt-14 mb-12.75 gap-16 sm:text-center xl:text-left">
          <div className="flex flex-col mb-16">
            <h1 className="sr-only">Your Geotagger home</h1>
            <h2 className="header-h4 text-[2.1875rem] text-primary leading-10 mb-4">
              Personal best guesses
            </h2>
            {topGuesses.length === 0 ? (
              <p className="body-p text-dark mb-8 max-w-[20rem] sm:max-w-none h-119.5">
                No guesses yet. Start playing to set your personal best!
              </p>
            ) : (
              <>
                <p className="body-p text-dark mb-8 max-w-[20rem] sm:max-w-none">
                  Your personal best guesses appear here. Go on and try to beat
                  your personal records or set new!
                </p>
                <div className="flex gap-4.25 mb-8 w-screen overflow-x-auto xl:w-284.75 xl:overflow-x-visible -ml-[calc((100vw-100%)/2)] xl:ml-0 px-8.75 xl:px-0 xl:mx-auto scrollbar-hide">
                  {topGuesses.map((g) => (
                    <div
                      className="relative flex shrink-0 w-[85%] sm:w-[calc(50%-1.0625rem)] xl:w-full xl:max-w-105 h-full max-w-86.25 max-h-48.5 xl:max-h-59 rounded-2xl gradient-background z-40 overflow-hidden mx-auto"
                      key={g.id}
                    >
                      <div
                        style={{ backgroundImage: `url(${g.imageUrl})` }}
                        className="w-full h-48.5 xl:h-59 rounded-2xl bg-cover bg-center"
                      >
                        <div className="w-full h-full gradient-background flex items-center-safe justify-center-safe">
                          <p className="text-2xl font-semibold text-white font-poppins">
                            {g.distanceMeters} m
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="flex flex-col">
            <div>
              <h2 className="header-h4 text-[2.1875rem] text-primary">
                New uploads
              </h2>
              <p className="body-p text-dark max-w-[20rem] sm:max-w-none mb-16">
                New uploads from users. Try to guess all the locations by
                pressing on a picture.
              </p>
            </div>
            {isLoading ? (
              <p className="body-p text-dark">Loading recent uploads...</p>
            ) : error ? (
              <p className="body-p text-red-500">{error}</p>
            ) : recentUploads.length === 0 ? (
              <p className="body-p text-dark">
                No uploads yet. Start adding places!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5.25 mb-12.75 w-full">
                {recentUploads.map((upload) => (
                  <button
                    type="button"
                    key={upload.id}
                    className="block p-0 rounded-2xl overflow-hidden w-full h-full max-w-104.75 max-h-48.25 xl:max-h-59.25 cursor-pointer mx-auto"
                    onClick={() => openModal(upload.id)}
                  >
                    <img
                      src={upload.imageUrl || placeholderImage}
                      alt={`Guess this place, uploaded ${new Date(upload.createdAt).toLocaleDateString()}`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.src = placeholderImage
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
            {hasMore && (
              <button
                type="button"
                onClick={loadMore}
                disabled={isLoadingMore}
                className="sign-in-primary w-full max-w-34.25 mx-auto"
              >
                {isLoadingMore ? 'Loading…' : 'Load more'}
              </button>
            )}
          </div>
        </div>
        {activeUploadId && (
          <div
            className="fixed top-0 left-0 w-full h-full bg-[#00000099] flex items-center justify-center z-50"
            onClick={closeModal}
          >
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-label="Guess where this photo was taken"
              className="relative flex flex-col xl:flex-row bg-white w-full max-w-94.5 sm:max-w-140 xl:max-w-325.25 max-h-[95vh] xl:max-h-99 p-7.5 xl:p-6 pb-6 rounded-[36px] mx-auto gap-7.25 overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                ref={closeRef}
                type="button"
                onClick={closeModal}
                className="button-outline-dark self-end xl:absolute xl:top-4 xl:right-4 z-10"
              >
                Close
              </button>
              <img
                src={activeUpload?.imageUrl || placeholderImage}
                alt="Street photo to guess"
                className="w-full h-full max-h-[185.5px] sm:max-h-75 xl:max-h-87 xl:max-w-153 object-cover rounded-2xl"
                onError={(e) => {
                  e.currentTarget.src = placeholderImage
                }}
              />
              <div className="flex flex-col w-full gap-7.25 xl:gap-0">
                <div className="w-full rounded-[19px]">
                  <Suspense fallback={<div>Loading map...</div>}>
                    <Map
                      position={markerPosition}
                      onMarkerDragEnd={handleMarkerDragEnd}
                      mapClassName="h-[11.5938rem]"
                    />
                  </Suspense>
                </div>
                <div className="flex flex-col h-full gap-4 justify-between xl:relative">
                  <div className="flex flex-col xl:flex-row xl:mt-4">
                    <div className="flex flex-col gap-2.75 body-p text-black text-[1rem]">
                      <label htmlFor="guess-distance">Error distance</label>
                      <input
                        id="guess-distance"
                        ref={distanceRef}
                        className="w-full h-full max-h-10 px-4 py-2 rounded"
                        type="text"
                        value={errorDistance}
                        readOnly
                      />
                    </div>
                    <div className="flex flex-col gap-2.75 body-p text-black text-[1rem]">
                      <label htmlFor="guess-location">
                        {width < 1280 ? `Location` : `Guessed location`}
                      </label>
                      <input
                        id="guess-location"
                        className="w-full h-full max-h-10 px-4 py-2 rounded"
                        type="text"
                        value={errorDistance ? locationAddress : ''}
                        readOnly
                      />
                    </div>
                  </div>
                  {(guessError || activeUpload?.mine) && (
                    <p className="body-p text-red-500 text-sm" role="alert">
                      {guessError ||
                        'This is your upload. Other players will guess it.'}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleGuess}
                    disabled={
                      isGuessing ||
                      !!errorDistance ||
                      activeUpload?.mine ||
                      activeUpload?.guessed
                    }
                    className="button-guess w-full xl:max-w-34.25 xl:absolute right-0 bottom-0 disabled:opacity-50"
                  >
                    {activeUpload?.guessed && !errorDistance
                      ? 'Already guessed'
                      : 'Guess'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  )
}

export default HomePageIn
