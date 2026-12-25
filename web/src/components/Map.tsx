import { useEffect, useId, useState, useRef } from 'react'

type MapProps = {
  position: [number, number]
  onMarkerDragEnd: (lat: number, lng: number) => void
  mapClassName?: string
}

const Map = ({
  position,
  onMarkerDragEnd,
  mapClassName = 'h-[15.9688rem]',
}: MapProps) => {
  const [isClient, setIsClient] = useState(false)
  const [LeafletComponents, setLeafletComponents] = useState<any>(null)
  const markerRef = useRef<any>(null)
  const mapRef = useRef<any>(null)
  const helpId = useId()

  useEffect(() => {
    setIsClient(true)

    const loadLeaflet = async () => {
      const L = await import('leaflet')
      const { MapContainer, TileLayer, Marker, useMapEvents } =
        await import('react-leaflet')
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

      const ClickToPlace = ({
        onPick,
      }: {
        onPick: (lat: number, lng: number) => void
      }) => {
        useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) })
        return null
      }

      setLeafletComponents({ MapContainer, TileLayer, Marker, ClickToPlace })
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

  const { MapContainer, TileLayer, Marker, ClickToPlace } = LeafletComponents

  const placeAtCenter = () => {
    const center = mapRef.current?.getCenter()
    if (center) onMarkerDragEnd(center.lat, center.lng)
  }

  return (
    <div className="flex flex-col gap-2">
      <MapContainer
        ref={mapRef}
        center={position}
        zoom={1}
        className={`w-full rounded-[19px] ${mapClassName}`}
        aria-describedby={helpId}
      >
        <ClickToPlace onPick={onMarkerDragEnd} />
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
      <p id={helpId} className="body-p text-dark text-[0.75rem]">
        Drag the pin or click the map. With a keyboard, focus the map, move it
        with the arrow keys (+ and - to zoom), then place the pin at the centre.
      </p>
      <button
        type="button"
        onClick={placeAtCenter}
        className="button-outline-dark"
      >
        Place pin at map centre
      </button>
    </div>
  )
}

export default Map
