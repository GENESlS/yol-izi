# Yolİzi

A lightweight, keyless open-source route planner and roadside stop explorer focused on Turkey. Enter a start and destination (or pick a preset route), view the path on an interactive map, and browse notable stops and photos along the corridor without needing any API key or billing account.

## Features

- **No API key required** — safe to host publicly (including GitHub Pages).
- **Interactive full-screen map** — powered by Leaflet with **OSM** (default), **Arazi** (topographic), and **Uydu** (satellite) layers.
- **Preset Turkish routes** — quick access to `İstanbul → İzmir`, `İzmir → Antalya (Sahil)`, and `İstanbul → Ankara`.
- **Flexible routing** — add, reorder, or remove up to 6 intermediate stops, reverse route direction, and switch between driving, walking, and cycling before clicking **Rotayı çiz**.
- **On-road stop discovery** — lists every discovered stop along the route with available thumbnails, short descriptions, and a **Fotoğraflı / Tümü** filter.
- **Synced map & sidebar** — clicking or hovering a stop highlights its pin and opens a detail card with **Önceki / Sonraki** navigation, **Rotaya ekle**, source link, and **Google’da ara**.
- **Minimal external lookups** — uses a built-in static list of Turkish cities, districts, and coastal towns while typing, and only triggers a single lookup when an unlisted place is submitted.

## Open-Source Services Used

- **Maps:** OpenStreetMap tiles (default), Esri World Topo Map, Esri World Imagery
- **Routing:** OSRM (`routing.openstreetmap.de` with `router.project-osrm.org` fallback)
- **Fallback geocoding:** Komoot Photon & OpenStreetMap Nominatim
- **Stops & photos:** Wikidata SPARQL, Turkish/English Wikipedia GeoSearch, Wikimedia Commons GeoSearch

## Tech Stack

- React 19 + TypeScript
- Vite
- Tailwind CSS v4
- Leaflet
- Lucide Icons