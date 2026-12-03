import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Compass,
  Database,
  Flame,
  Layers,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { AppPage } from '../types';

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
}

const WORKFLOW_STEPS = [
  {
    step: '01. Select Road Coordinates',
    description:
      'Pick any corridor on the OpenStreetMap interface or enter exact latitude and longitude coordinates.',
  },
  {
    step: '02. Input Environmental Factors',
    description:
      'Specify weather, road surface condition, traffic density, visibility, time of day, and speed limit.',
  },
  {
    step: '03. Random Forest & DBSCAN Analysis',
    description:
      'The backend combines spatial accident proximity with a trained Random Forest classifier and DBSCAN clusters.',
  },
  {
    step: '04. Review Risk Score & Guidance',
    description:
      'Receive Low, Medium, or High risk classification, contributing factors, and actionable safety guidance.',
  },
];

const CORE_CAPABILITIES = [
  {
    title: 'Relative Risk Classification',
    detail:
      'Classifies road segments into Low, Medium, or High relative risk using Random Forest inference trained on location-time exposure observations.',
    icon: Activity,
  },
  {
    title: 'DBSCAN Spatial Hotspot Clustering',
    detail:
      'Groups dense historical synthetic accident points using Haversine distance clustering to surface high-concentration road corridors.',
    icon: Flame,
  },
  {
    title: 'Interactive Leaflet & GeoJSON Map',
    detail:
      'Explore marker clusters, density heatmaps, risk/weather/date filters, and click-to-predict coordinate transfer.',
    icon: MapPin,
  },
  {
    title: 'Persistent SQLite Analytics',
    detail:
      'Stores prediction records, historical incident layers, and computed hotspot centroids with searchable history management.',
    icon: Database,
  },
];

const TECH_STACK = [
  { layer: 'Frontend Interface', stack: 'HTML5, CSS3, Bootstrap 5 / Tailwind, Chart.js' },
  { layer: 'GIS & Mapping', stack: 'Leaflet.js, OpenStreetMap, GeoJSON, MarkerCluster, Heatmap' },
  { layer: 'Machine Learning', stack: 'Random Forest Classifier, DBSCAN Clustering, Location-Grouped CV' },
  { layer: 'Backend & Storage', stack: 'Python Flask / Express REST APIs, SQLite Database' },
];

export function HomePage({ onNavigate }: HomePageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative rounded-xl overflow-hidden bg-[#0B1528] border border-slate-800">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-medium text-emerald-400 tracking-wide">
                Academic Decision-Support Platform · Geospatial ML &amp; Road Safety
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                AI-Based Road Accident Risk Prediction &amp; Hotspot Detection System
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                Estimate relative road-segment risk from weather, traffic, visibility, and road
                surface conditions while uncovering high-density accident clusters across urban
                and highway corridors using DBSCAN spatial clustering.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('predict')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>Predict Risk</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                <span>Explore Map</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-[360px] bg-slate-900">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/hero_road_corridor_1796282931850.jpg"
                alt="Aerial twilight view of a multi-lane highway interchange"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0B1528] to-slate-800">
                <Layers className="w-10 h-10 text-emerald-400 mb-3" />
                <p className="text-sm font-medium text-slate-200">
                  Geospatial Corridor Monitoring
                </p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1528]/80 via-[#0B1528]/20 to-transparent pointer-events-none" />
          </div>
        </div>
      </section>

      {/* 4-Column Quick Objective Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Risk Classification</p>
          <p className="text-lg font-bold text-slate-900">Low · Medium · High</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Calibrated relative risk scoring from 0 to 100 with driving guidance.
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Spatial Clustering</p>
          <p className="text-lg font-bold text-slate-900">DBSCAN Hotspots</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Haversine coordinate density clustering over historical incident logs.
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Validation Method</p>
          <p className="text-lg font-bold text-slate-900">Location-Grouped CV</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Holdout corridor cross-validation to prevent spatial data leakage.
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Educational Scope</p>
          <p className="text-lg font-bold text-slate-900">Decision Support</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Built on synthetic educational data; not a certified live warning system.
          </p>
        </div>
      </section>

      {/* Project Objective + How the System Works */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 sm:p-7 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-slate-700">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <h3 className="text-lg font-bold text-slate-900">Project Objective</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Road traffic incidents frequently cluster around complex intersections, high-speed
              corridors, and degraded visibility conditions. This platform assists traffic
              researchers and learners in identifying potentially accident-prone locations and
              evaluating relative situational risk.
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Historical hotspots derived from DBSCAN clustering are kept clearly distinct from
              model-predicted point risk zones so planners can separate past incident density from
              real-time environmental conditions.
            </p>
          </div>
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>240 synthetic incident logs · 720 exposure rows</span>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="font-medium text-slate-900 hover:underline whitespace-nowrap"
            >
              Read methodology
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 sm:p-7 space-y-5">
          <h3 className="text-lg font-bold text-slate-900">How the System Works</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="p-4 rounded-lg bg-[#F4F6F9] border border-slate-200/80 space-y-1.5"
              >
                <p className="text-sm font-semibold text-slate-900">{item.step}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Features & Technology Stack */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 sm:p-7 space-y-5">
          <h3 className="text-lg font-bold text-slate-900">Core Capabilities</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {CORE_CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div key={cap.title} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-[#0B1528] shrink-0" />
                    <h4 className="text-sm font-semibold text-slate-900">{cap.title}</h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{cap.detail}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 sm:p-7 space-y-4">
          <h3 className="text-lg font-bold text-slate-900">Technology Stack</h3>
          <div className="divide-y divide-slate-100">
            {TECH_STACK.map((row) => (
              <div key={row.layer} className="py-3 first:pt-0 last:pb-0">
                <p className="text-xs font-semibold text-slate-500">{row.layer}</p>
                <p className="text-sm text-slate-800 mt-0.5">{row.stack}</p>
              </div>
            ))}
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#0B1528] hover:underline"
            >
              <span>Open Analytics Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
