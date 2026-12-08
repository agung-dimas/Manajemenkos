"use client"

import { useEffect, useRef, useState } from "react"
import "leaflet/dist/leaflet.css"
import type L from "leaflet"
import {
  formatMapPriceRange,
  type PalembangMapKost,
} from "@/src/lib/palembang-map-seed"

interface PalembangLeafletMapProps {
  kosts: PalembangMapKost[]
  selectedId: string | null
  onSelect: (id: string) => void
}

function getMarkerColor(type: PalembangMapKost["type"]) {
  if (type === "PUTRA") return "#2563EB"
  if (type === "PUTRI") return "#E11D48"
  return "#059669"
}

function getTypeLabel(type: PalembangMapKost["type"]) {
  if (type === "PUTRA") return "Putra"
  if (type === "PUTRI") return "Putri"
  return "Campur"
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
}

export function PalembangLeafletMap({
  kosts,
  selectedId,
  onSelect,
}: PalembangLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const leafletRef = useRef<typeof L | null>(null)
  const markersLayerRef = useRef<L.LayerGroup | null>(null)
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map())
  const onSelectRef = useRef(onSelect)
  const [mapReady, setMapReady] = useState(false)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  // Initialize Leaflet map once on mount
  useEffect(() => {
    let active = true
    let resizeObserver: ResizeObserver | null = null
    let t1: ReturnType<typeof setTimeout> | null = null
    let t2: ReturnType<typeof setTimeout> | null = null

    async function initMap() {
      if (!containerRef.current || mapRef.current) return
      const leaflet = (await import("leaflet")).default
      if (!active || !containerRef.current) return

      leafletRef.current = leaflet

      const map = leaflet.map(containerRef.current, {
        center: [-2.992, 104.765],
        zoom: 13,
        zoomControl: true,
        tapHold: true,
      })

      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        })
        .addTo(map)

      const layerGroup = leaflet.layerGroup().addTo(map)
      mapRef.current = map
      markersLayerRef.current = layerGroup
      setMapReady(true)

      // Ensure mobile layout dimensions are recalculated after render
      map.invalidateSize()
      t1 = setTimeout(() => map.invalidateSize(), 150)
      t2 = setTimeout(() => map.invalidateSize(), 450)

      if (typeof ResizeObserver !== "undefined" && containerRef.current) {
        resizeObserver = new ResizeObserver(() => {
          map.invalidateSize()
        })
        resizeObserver.observe(containerRef.current)
      }
    }

    initMap()

    return () => {
      active = false
      if (t1) clearTimeout(t1)
      if (t2) clearTimeout(t2)
      if (resizeObserver) resizeObserver.disconnect()
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
      markersLayerRef.current = null
      markerMapRef.current.clear()
      setMapReady(false)
    }
  }, [])

  // Sync markers whenever map becomes ready or filtered kosts / selection changes
  useEffect(() => {
    const leaflet = leafletRef.current
    const map = mapRef.current
    const layer = markersLayerRef.current
    if (!mapReady || !leaflet || !map || !layer) return

    layer.clearLayers()
    markerMapRef.current.clear()

    kosts.forEach((kost) => {
      const color = getMarkerColor(kost.type)
      const isSelected = kost.id === selectedId
      const size = isSelected ? 22 : 18
      const border = isSelected ? "3px solid #111827" : "2.5px solid #ffffff"
      const shadow = isSelected
        ? "0 0 0 5px rgba(5,150,105,0.28), 0 4px 10px rgba(0,0,0,0.35)"
        : "0 2px 6px rgba(0,0,0,0.32)"

      const icon = leaflet.divIcon({
        className: "ngekost-map-pin",
        html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${border};box-shadow:${shadow};transition:all .15s ease;"></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2],
      })

      const priceText = formatMapPriceRange(kost.priceMin, kost.priceMax)
      const mapsUrl = `https://www.google.com/maps?q=${kost.latitude},${kost.longitude}`
      const popupHtml = `
        <div style="min-width:200px;max-width:250px;font-family:system-ui,-apple-system,sans-serif;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span style="display:inline-block;padding:2px 7px;border-radius:6px;font-size:10px;font-weight:700;color:#fff;background:${color};">
              Kost ${getTypeLabel(kost.type)}
            </span>
            <span style="font-size:11px;color:#475569;font-weight:600;">${kost.totalRooms} Kamar</span>
          </div>
          <div style="font-size:13.5px;font-weight:700;color:#0f172a;margin-bottom:3px;">
            ${escapeHtml(kost.name)}
          </div>
          <div style="font-size:12.5px;font-weight:800;color:#059669;margin-bottom:5px;">
            ${escapeHtml(priceText)} <span style="font-weight:400;color:#64748b;font-size:11px;">/ bulan</span>
          </div>
          <div style="font-size:11px;color:#475569;line-height:1.4;margin-bottom:8px;">
            ${escapeHtml(kost.address)}
          </div>
          <a href="${mapsUrl}" target="_blank" rel="noreferrer"
             style="display:inline-block;font-size:11px;font-weight:700;color:#059669;text-decoration:underline;">
            Buka Rute di Google Maps &rarr;
          </a>
        </div>
      `

      const marker = leaflet
        .marker([kost.latitude, kost.longitude], {
          icon,
          zIndexOffset: isSelected ? 500 : 0,
        })
        .bindPopup(popupHtml)

      marker.on("click", () => {
        onSelectRef.current(kost.id)
      })

      marker.addTo(layer)
      markerMapRef.current.set(kost.id, marker)
    })
  }, [mapReady, kosts, selectedId])

  // Fly to selected kost when clicked from the list
  useEffect(() => {
    const map = mapRef.current
    if (!mapReady || !map || !selectedId) return
    const target = kosts.find((k) => k.id === selectedId)
    if (!target) return

    map.flyTo([target.latitude, target.longitude], Math.max(map.getZoom(), 15), {
      duration: 0.55,
    })
    const marker = markerMapRef.current.get(selectedId)
    if (marker) {
      marker.openPopup()
    }
  }, [mapReady, selectedId, kosts])

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: "100%", minHeight: "380px" }}
      className="w-full h-full min-h-[380px] rounded-2xl overflow-hidden z-0"
    />
  )
}
