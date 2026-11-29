import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  Compass,
  ExternalLink,
  Hospital,
  Loader2,
  MapPin,
  Navigation,
  Search,
  ShieldAlert,
  Stethoscope,
  X,
} from "lucide-react";
import {
  AiBadgeLabel,
  EmptyStateCard,
  FormattedHealthText,
  GeminiConnectionBadge,
  MedicalSafetyFooter,
  ScreenDisplayHeader,
  SectionKicker,
  SelectableChip,
  SophisticatedCard,
  SophisticatedNestedCard,
  VitalisPrimaryButton,
  VitalisSecondaryButton,
} from "../components/VitalisUi";
import { VitalisAiClient } from "../services/aiClient";
import { useVitalis } from "../store/VitalisContext";
import type { NearbyCareSearchResult } from "../types/vitalis";

const FACILITY_TYPES = [
  "All Medical Facilities",
  "Hospitals",
  "Medical Centers",
  "Clinics",
  "Health Centers",
  "Urgent Care",
  "Pharmacies",
] as const;

const QUICK_CARE_PRESETS: Array<{ label: string; facilityType: string; query: string }> = [
  {
    label: "24/7 Emergency Hospital",
    facilityType: "Hospitals",
    query: "24-hour emergency hospital",
  },
  {
    label: "Walk-In Clinic",
    facilityType: "Clinics",
    query: "walk-in general medical clinic",
  },
  {
    label: "Community Health Center",
    facilityType: "Health Centers",
    query: "primary care health center",
  },
  {
    label: "Diagnostic & Blood Lab",
    facilityType: "Medical Centers",
    query: "diagnostic lab blood test medical center",
  },
];

export const CareLocatorScreen: React.FC = () => {
  const { state, isOnline } = useVitalis();
  const profile = state.profile;

  const [facilityType, setFacilityType] = useState<string>("All Medical Facilities");
  const [query, setQuery] = useState<string>("");
  const [locationText, setLocationText] = useState<string>(() => profile?.countryRegion?.trim() || "");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [result, setResult] = useState<NearbyCareSearchResult | null>(null);

  useEffect(() => {
    if (!locationText && profile?.countryRegion?.trim()) {
      setLocationText(profile.countryRegion.trim());
    }
  }, [profile?.countryRegion, locationText]);

  const requestGpsLocation = (): Promise<{ lat: number; lng: number } | null> => {
    if (!("geolocation" in navigator)) {
      setLocationNotice("Geolocation is not supported in this browser. Enter a city or postal code below.");
      return Promise.resolve(null);
    }

    setLocating(true);
    setLocationNotice(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const next = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setCoords(next);
          setLocating(false);
          resolve(next);
        },
        (err) => {
          setLocating(false);
          if (err.code === err.PERMISSION_DENIED) {
            setLocationNotice(
              "Location permission was denied. You can still search by typing a city, neighborhood, or postal code."
            );
          } else {
            setLocationNotice(
              "Could not read GPS coordinates right now. Enter a city, neighborhood, or postal code instead."
            );
          }
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 120000,
        }
      );
    });
  };

  const runSearch = async (overrides?: {
    facilityType?: string;
    query?: string;
    coordsOverride?: { lat: number; lng: number } | null;
  }) => {
    if (!isOnline) {
      setSearchError("You are currently offline. Live Google Maps facility lookup requires an internet connection.");
      return;
    }

    const activeFacility = overrides?.facilityType ?? facilityType;
    const activeQuery = overrides?.query ?? query;
    const activeCoords = overrides?.coordsOverride !== undefined ? overrides.coordsOverride : coords;

    if (!activeCoords && !locationText.trim()) {
      setSearchError("Tap Use Current GPS or enter a city, neighborhood, or postal code first.");
      return;
    }

    setSearching(true);
    setSearchError(null);

    try {
      const response = await VitalisAiClient.searchNearbyCare({
        facilityType: activeFacility,
        query: activeQuery,
        locationText: locationText.trim(),
        lat: activeCoords?.lat ?? null,
        lng: activeCoords?.lng ?? null,
        regionHint: profile?.countryRegion?.trim() || "",
      });
      setResult(response);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Failed to search nearby care facilities.");
    } finally {
      setSearching(false);
    }
  };

  const handleUseGpsAndOptionallySearch = async () => {
    const resolved = await requestGpsLocation();
    if (resolved && !result) {
      await runSearch({ coordsOverride: resolved });
    }
  };

  const handlePresetClick = (preset: { facilityType: string; query: string }) => {
    setFacilityType(preset.facilityType);
    setQuery(preset.query);
    if (coords || locationText.trim()) {
      void runSearch({ facilityType: preset.facilityType, query: preset.query });
    }
  };

  return (
    <div className="space-y-6">
      <ScreenDisplayHeader
        kicker="Google Maps Grounding · Gemini 4"
        title="Find Nearby Care"
        subtitle="Locate real medical centers, clinics, community health centers, hospitals, and pharmacies using live Google Maps data."
        actions={<GeminiConnectionBadge isOnline={isOnline} />}
      />

      {/* Search & Location Controls */}
      <SophisticatedCard className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SectionKicker>Location & Facility Filter</SectionKicker>
            <h2 className="mt-0.5 text-lg font-extrabold text-[#171E19]">
              Search Medical Facilities Near You
            </h2>
          </div>
          <AiBadgeLabel label="Google Maps Grounded" />
        </div>

        {/* Location Bar */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
          <div className="space-y-1.5">
            <label
              htmlFor="care-location-input"
              className="block text-xs font-extrabold uppercase tracking-wider text-[#56645C]"
            >
              City, Neighborhood, Postal Code, or Area
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#56645C]" />
              <input
                id="care-location-input"
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void runSearch();
                  }
                }}
                placeholder="e.g., Austin, TX or 94107 or Downtown Toronto"
                className="w-full rounded-2xl border border-[#B7C6C2] bg-white py-2.5 pl-10 pr-4 text-sm text-[#171E19] placeholder:text-[#56645C]/70 focus:border-[#CA0013] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-end gap-2">
            <VitalisSecondaryButton
              icon={
                locating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Compass className="h-4 w-4 text-[#CA0013]" />
                )
              }
              onClick={() => void handleUseGpsAndOptionallySearch()}
              disabled={locating}
              className="h-[42px]"
            >
              {locating ? "Locating…" : coords ? "Refresh GPS" : "Use Current GPS"}
            </VitalisSecondaryButton>

            {coords ? (
              <button
                type="button"
                onClick={() => setCoords(null)}
                title="Clear GPS coordinates"
                className="inline-flex h-[42px] items-center gap-1 rounded-full border border-[#266F4B]/30 bg-[#E4EFE9] px-3 text-xs font-bold text-[#174B31] hover:bg-[#d6e8de]"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span className="tabular-nums">
                  {coords.lat.toFixed(2)}, {coords.lng.toFixed(2)}
                </span>
                <X className="h-3.5 w-3.5 ml-0.5" />
              </button>
            ) : null}
          </div>
        </div>

        {locationNotice ? (
          <div className="flex items-start gap-2 rounded-2xl border border-[#B46A00]/30 bg-[#F8EEDB] px-3.5 py-2.5 text-xs font-semibold text-[#754400]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B46A00]" />
            <span>{locationNotice}</span>
          </div>
        ) : null}

        {/* Facility Type Filter Chips */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#56645C]">
            Facility Type
          </div>
          <div className="flex flex-wrap gap-2">
            {FACILITY_TYPES.map((item) => (
              <SelectableChip
                key={item}
                label={item}
                selected={facilityType === item}
                onClick={() => setFacilityType(item)}
              />
            ))}
          </div>
        </div>

        {/* Specific Care Query + Submit */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
          <div className="space-y-1.5">
            <label
              htmlFor="care-specialty-input"
              className="block text-xs font-extrabold uppercase tracking-wider text-[#56645C]"
            >
              Optional Specialty, Service, or Care Need
            </label>
            <div className="relative">
              <Stethoscope className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#56645C]" />
              <input
                id="care-specialty-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void runSearch();
                  }
                }}
                placeholder="e.g., cardiology, pediatric clinic, blood draw lab, 24-hour emergency"
                className="w-full rounded-2xl border border-[#B7C6C2] bg-white py-2.5 pl-10 pr-4 text-sm text-[#171E19] placeholder:text-[#56645C]/70 focus:border-[#CA0013] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-end">
            <VitalisPrimaryButton
              icon={
                searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )
              }
              onClick={() => void runSearch()}
              disabled={searching || !isOnline}
              className="h-[42px] w-full md:w-auto"
            >
              {searching ? "Searching Maps…" : "Search Nearby Care"}
            </VitalisPrimaryButton>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#B7C6C2]/30 pt-3">
          <span className="text-xs font-bold text-[#56645C]">Quick searches:</span>
          {QUICK_CARE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handlePresetClick(preset)}
              disabled={searching}
              className="rounded-xl border border-[#B7C6C2]/60 bg-[#EEEBE3]/65 px-3 py-1 text-xs font-bold text-[#171E19] transition-colors hover:bg-[#E6ECEA] disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {searchError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[#CA0013]/35 bg-[#FCE6E8] px-4 py-3 text-xs font-semibold text-[#8C000E]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#CA0013]" />
            <span>{searchError}</span>
          </div>
        ) : null}
      </SophisticatedCard>

      {/* Emergency Note */}
      <div className="flex items-start gap-3 rounded-[20px] border border-[#CA0013]/30 bg-[#FCE6E8]/70 px-4 py-3 text-xs text-[#171E19]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#CA0013]" />
        <p className="leading-relaxed">
          <strong className="font-extrabold text-[#CA0013]">Emergency notice:</strong> If you or
          someone nearby has chest pain, trouble breathing, severe bleeding, stroke symptoms, or
          loss of consciousness, call your local emergency number immediately rather than waiting
          for a search result.
        </p>
      </div>

      {/* Results Area */}
      {searching ? (
        <SophisticatedCard className="flex flex-col items-center justify-center py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#CA0013]" />
          <div className="mt-3 text-base font-extrabold text-[#171E19]">
            Searching Google Maps for nearby medical facilities…
          </div>
          <p className="mt-1 text-xs text-[#56645C]">
            Fetching verified locations, clinics, and hospitals for your area.
          </p>
        </SophisticatedCard>
      ) : result ? (
        <div className="space-y-6">
          {/* Verified Google Maps Place Cards */}
          <SophisticatedCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <SectionKicker>Verified Google Maps Results</SectionKicker>
                <h2 className="mt-0.5 text-lg font-extrabold text-[#171E19]">
                  {result.places.length > 0
                    ? `${result.places.length} Nearby Facilities Found`
                    : "Maps Search Summary"}
                </h2>
              </div>
              {result.searchScopeLabel ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#B7C6C2]/60 bg-[#EEEBE3] px-3 py-1 text-xs font-bold text-[#171E19]">
                  <MapPin className="h-3.5 w-3.5 text-[#CA0013]" />
                  <span>{result.searchScopeLabel}</span>
                </span>
              ) : null}
            </div>

            {result.places.length === 0 ? (
              <p className="text-sm text-[#56645C]">
                No individual Google Maps place links were returned for that exact filter. Try
                broadening to &ldquo;All Medical Facilities&rdquo; or adding a nearby city name, and
                review the AI summary below.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {result.places.map((place, idx) => (
                  <SophisticatedNestedCard
                    key={`${place.placeId || place.uri || place.title}_${idx}`}
                    className="flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#171E19] text-white">
                            {facilityType === "Hospitals" ? (
                              <Hospital className="h-4 w-4" />
                            ) : (
                              <Building2 className="h-4 w-4" />
                            )}
                          </div>
                          <div>
                            <h3 className="text-sm font-extrabold text-[#171E19] leading-snug">
                              {place.title}
                            </h3>
                            {place.placeId ? (
                              <div className="mt-0.5 text-[11px] font-semibold text-[#56645C]">
                                Verified Google Maps Place
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {place.text ? (
                        <p className="text-xs leading-relaxed text-[#56645C]">{place.text}</p>
                      ) : null}

                      {place.reviewSnippets.length > 0 ? (
                        <div className="space-y-1.5 rounded-xl border border-[#B7C6C2]/35 bg-white/80 p-2.5">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#56645C]">
                            Maps Review Highlights
                          </div>
                          {place.reviewSnippets.map((snip, sIdx) => (
                            <div key={sIdx} className="text-xs text-[#171E19]">
                              {snip.title ? <span>&ldquo;{snip.title}&rdquo;</span> : null}
                              {snip.relativePublishTimeDescription ? (
                                <span className="ml-1.5 text-[11px] text-[#56645C]">
                                  · {snip.relativePublishTimeDescription}
                                </span>
                              ) : null}
                              {snip.googleMapsUri ? (
                                <a
                                  href={snip.googleMapsUri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-1.5 inline-flex items-center gap-0.5 font-bold text-[#CA0013] hover:underline"
                                >
                                  <span>View review</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {place.uri ? (
                      <div className="pt-1">
                        <a
                          href={place.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#171E19] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#2E3A32]"
                        >
                          <MapPin className="h-3.5 w-3.5 text-[#CA0013]" />
                          <span>Open in Google Maps</span>
                          <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                        </a>
                      </div>
                    ) : null}
                  </SophisticatedNestedCard>
                ))}
              </div>
            )}
          </SophisticatedCard>

          {/* Grounded AI Overview */}
          {result.summaryText ? (
            <SophisticatedCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <SectionKicker>Grounded Care Summary</SectionKicker>
                  <h2 className="mt-0.5 text-lg font-extrabold text-[#171E19]">
                    Facility Breakdown & Care Notes
                  </h2>
                </div>
                <AiBadgeLabel label="Maps Grounded" />
              </div>
              <div className="rounded-2xl border border-[#B7C6C2]/40 bg-white/80 p-4">
                <FormattedHealthText text={result.summaryText} />
              </div>
              <p className="text-[11px] text-[#56645C]">
                Always confirm current clinic hours, accepted insurance, and urgent-care intake
                requirements directly with the facility before traveling.
              </p>
            </SophisticatedCard>
          ) : null}
        </div>
      ) : (
        <EmptyStateCard
          icon={<MapPin className="h-6 w-6 text-[#CA0013]" />}
          title="Search Nearby Medical Centers, Clinics & Hospitals"
          description="Share your current GPS location or enter any city or postal code above, pick a facility category, and Vitalis will look up verified Google Maps options near you."
          action={
            <VitalisPrimaryButton
              icon={<Compass className="h-4 w-4" />}
              onClick={() => void handleUseGpsAndOptionallySearch()}
              disabled={!isOnline || locating}
            >
              Use Current GPS & Search
            </VitalisPrimaryButton>
          }
        />
      )}

      <MedicalSafetyFooter isDemo={Boolean(profile?.isDemoProfile)} />
    </div>
  );
};
