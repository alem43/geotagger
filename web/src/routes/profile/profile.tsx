import Footer from '@/components/Footer'
import Header from '@/components/Header'
import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import * as z from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import mobileProfilePictureDefault from '../../images/mobile-profile-picture-default.svg'
import placeholderImage from '../../images/placeholder-image.png'
import { lazy, Suspense } from 'react'
import AccountData from '@/components/AccountData'

const Map = lazy(() => import('@/components/Map'))

export const Route = createFileRoute('/profile/profile')({
  component: RouteComponent,
})

function RouteComponent() {
  const { isSignedIn, isLoading, user, setUser } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading && !isSignedIn) navigate({ to: '/auth/signIn' })
  }, [isLoading, isSignedIn])

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const [isSavingProfile, setIsSavingProfile] = useState(false)

  const saveProfile = async () => {
    setIsSavingProfile(true)
    setProfileMessage('')
    try {
      const api = import.meta.env.VITE_API_URL
      const res = await fetch(`${api}/me`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ firstName, lastName }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        setProfileMessage(body?.error ?? 'Could not save your profile.')
        return
      }
      setUser(body)

      if (currentPassword || newPassword) {
        const pw = await fetch(`${api}/me/password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ currentPassword, newPassword }),
        })
        const pwBody = await pw.json().catch(() => null)
        if (!pw.ok) {
          setProfileMessage(pwBody?.error ?? 'Could not change your password.')
          return
        }
        setCurrentPassword('')
        setNewPassword('')
      }
      setProfileMessage('Saved.')
    } catch {
      setProfileMessage('Network error. Try again.')
    } finally {
      setIsSavingProfile(false)
    }
  }

  const geotagValuesSchema = z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })

  type GeotagValues = z.infer<typeof geotagValuesSchema>

  const [markerPosition, setMarkerPosition] = useState<[number, number]>([
    48.864716, 2.349014,
  ])

  const [address, setAddress] = useState<string>('Loading address...')
  const [isLoadingAddress, setIsLoadingAddress] = useState(false)
  const [imageUrl, setImageUrl] = useState('')
  const [isLoadingImage, setIsLoadingImage] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<GeotagValues>({
    resolver: zodResolver(geotagValuesSchema),
    defaultValues: {
      lat: markerPosition[0],
      lng: markerPosition[1],
    },
  })

  const GEOAPIFY_KEY = import.meta.env.VITE_GEOAPIFY_KEY

  const fetchAddress = async (lat: number, lng: number) => {
    setIsLoadingAddress(true)
    try {
      const response = await fetch(
        `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&apiKey=${GEOAPIFY_KEY}
`,
      )

      if (!response.ok) {
        throw new Error('Failed to fetch address')
      }

      const result = await response.json()

      if (result.features && result.features.length > 0) {
        setAddress(result.features[0].properties.formatted)
      } else {
        setAddress('No address found')
      }
    } catch (error) {
      console.error('Geocoding error:', error)
      setAddress('Error fetching address')
    } finally {
      setIsLoadingAddress(false)
    }
  }

  useEffect(() => {
    fetchAddress(markerPosition[0], markerPosition[1])
    fetchPreviewImage(markerPosition[0], markerPosition[1])
  }, [markerPosition])

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName)
      setLastName(user.lastName)
    }
  }, [user])

  const handleMarkerDragEnd = (newLat: number, newLng: number) => {
    setMarkerPosition([newLat, newLng])
    setValue('lat', newLat)
    setValue('lng', newLng)
    fetchAddress(newLat, newLng)
  }

  const fetchPreviewImage = async (lat: number, lng: number) => {
    setIsLoadingImage(true)
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/geotags/preview?lat=${lat}&lng=${lng}`,
        {
          credentials: 'include',
        },
      )

      if (response.ok) {
        const data = await response.json()
        if (data.imageUrl) {
          setImageUrl(data.imageUrl)
        } else {
          setImageUrl('')
        }
      }
    } catch (error) {
      console.error('Preview error:', error)
    } finally {
      setIsLoadingImage(false)
    }
  }

  const onSubmit = async (data: GeotagValues) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/geotags`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          lat: data.lat,
          lng: data.lng,
        }),
      })

      if (response.ok) {
        const geotag = await response.json()
        setImageUrl(geotag.imageUrl)
        alert('Geotag created successfully!')
      } else {
        const body = await response.json().catch(() => null)
        alert(body?.error ?? 'Failed to create geotag')
      }
    } catch (error) {
      console.error('Network error:', error)
      alert('Network error')
    }
  }

  return (
    <>
      <Header />
      <main>
        <div className="flex flex-col xl:flex-row gap-10.5 mx-auto mb-17.25 w-full max-w-85.5 xl:max-w-325 mt-8 xl:mt-10">
          <div className="flex flex-col w-full h-full xl:max-h-189.75 xl:max-w-105 p-6 pt-4 box-shadow rounded-2xl gap-7.25">
            <div className="flex flex-col pt-20 pb-16.25 gap-6">
              <div className="flex flex-col items-center-safe">
                <img
                  src={
                    user?.profilePictureUrl
                      ? `${import.meta.env.VITE_API_URL}/uploads/profiles/${user.profilePictureUrl}`
                      : mobileProfilePictureDefault
                  }
                  alt=""
                  className="w-20 h-20 rounded-[50%] mb-6 object-cover"
                />
                <p className="header-h4 text-[2.1875rem] text-dark">
                  {user ? `${user.firstName} ${user.lastName}` : 'Loading...'}
                </p>
              </div>
              <div className="flex flex-col w-full h-full max-h-37 gap-4">
                <div className="flex flex-col gap-2">
                  <p className="body-p text-dark">Name</p>
                  <input
                    type="text"
                    className="w-full h-full max-h-8.5 box-shadow text-dark text-[0.75rem] px-4 py-2 rounded-2xl"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    maxLength={50}
                    aria-label="First name"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <p className="body-p text-dark">Surname</p>
                  <input
                    type="text"
                    className="w-full h-full max-h-8.5 box-shadow text-dark text-[0.75rem] px-4 py-2 rounded-2xl"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    maxLength={50}
                    aria-label="Last name"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <p className="body-p text-dark">Email</p>
                <input
                  type="email"
                  className="w-full h-full max-h-8.5 box-shadow text-dark text-[0.75rem] px-4 py-2 rounded-2xl opacity-70"
                  value={user?.email ?? ''}
                  readOnly
                  aria-label="Email"
                />
              </div>
              <div className="flex flex-col gap-2">
                <p className="body-p text-dark">Change password</p>
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-full max-h-8.5 box-shadow text-dark text-[0.75rem] px-4 py-2 rounded-2xl"
                />
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="New password (8+ characters)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-full max-h-8.5 box-shadow text-dark text-[0.75rem] px-4 py-2 rounded-2xl"
                />
              </div>
            </div>
            {profileMessage && (
              <p className="body-p text-dark text-sm" role="status">
                {profileMessage}
              </p>
            )}
            <button
              type="button"
              onClick={saveProfile}
              disabled={isSavingProfile}
              className="sign-up-primary disabled:opacity-50"
            >
              {isSavingProfile ? 'Saving…' : 'Save profile'}
            </button>
            <AccountData />
          </div>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col w-full h-full min-h-174 xl:max-h-189.75 xl:max-w-105 p-6 pt-4 box-shadow rounded-2xl gap-3.25"
          >
            <div className="flex flex-col gap-2">
              {isLoadingImage ? 'Loading...' : 'Upload image:'}
            </div>
            <img
              src={imageUrl || placeholderImage}
              alt="placeholder image"
              className="xl:max-h-[215.5px] object-cover rounded-2xl"
              onError={(e) => {
                e.currentTarget.src = placeholderImage
              }}
            />
            <input
              type="hidden"
              {...register('lat', { valueAsNumber: true })}
            />
            <input
              type="hidden"
              {...register('lng', { valueAsNumber: true })}
            />
            <Suspense fallback={<div>Loading map...</div>}>
              <Map
                position={markerPosition}
                onMarkerDragEnd={handleMarkerDragEnd}
              />
            </Suspense>
            <div className="flex flex-col gap-4">
              <p className="body-p text-dark text-[1rem]">Location</p>
              <div className="px-4 py-2">
                <p className="body-p text-dark text-[1rem] min-h-12">
                  {isLoadingAddress ? 'Loading address...' : address}
                </p>
              </div>
            </div>
            <button
              type="submit"
              className="sign-up-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Adding...' : 'Add place'}
            </button>
          </form>
          <div className="flex flex-col gap-6">
            <div className="gradient-background rounded-2xl"></div>
            <div className="gradient-background rounded-2xl"></div>
            <div className="gradient-background rounded-2xl"></div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
