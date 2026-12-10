import { useEffect, useState, useRef } from 'react'

type MapProps = {
  position: [number, number]
  onMarkerDragEnd: (lat: number, lng: number) => void
}

const Map = ({ position, onMarkerDragEnd }: MapProps) => {
  const [isClient, setIsClient] = useState(false)
  const [LeafletComponents, setLeafletComponents] = useState<any>(null)
  const markerRef = useRef<any>(null)

  useEffect(() => {
    setIsClient(true)

    const loadLeaflet = async () => {
      const L = await import('leaflet')
      const { MapContainer, TileLayer, Marker } = await import('react-leaflet')
      await import('leaflet/dist/leaflet.css')

      const [icon, icon2x, shadow] = await Promise.all([
        import('leaflet/dist/images/marker-icon.png'),
        import('leaflet/dist/images/marker-icon-2x.png'),
        import('leaflet/dist/images/marker-shadow.png'),
      ])

      delete (L.Icon.Default.prototype as any)._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: icon2x.default,
        iconUrl: icon.default,
        shadowUrl: shadow.default,
      })

      setLeafletComponents({ MapContainer, TileLayer, Marker })
    }

    loadLeaflet()
  }, [])

  const handleDragEnd = () => {
    const marker = markerRef.current
    if (marker) {
      const { lat, lng } = marker.getLatLng()
      onMarkerDragEnd(lat, lng)
    }
  }

  if (!isClient || !LeafletComponents) return null

  const { MapContainer, TileLayer, Marker } = LeafletComponents

  return (
    <MapContainer
      center={position}
      zoom={1}
      className="w-full h-[15.9688rem] rounded-[19px]"
    >
      <TileLayer
        url="https://tile.openstreetmap.de/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <Marker
        position={position}
        draggable
        ref={markerRef}
        eventHandlers={{ dragend: handleDragEnd }}
      />
    </MapContainer>
  )
}

export default Map
