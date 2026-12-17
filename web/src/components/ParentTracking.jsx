import { MapPin } from "lucide-react";
import React, {
  useEffect,
  useState,
  useRef,
} from "react";

import {
  GoogleMap,
  MarkerF,
  useJsApiLoader,
} from "@react-google-maps/api";

import { api } from "../api";


const mapContainerStyle = {
  width: "100%",
  height: "420px",
};

function GoogleTrackingMap({ apiKey, center, title }) {
  const { isLoaded, loadError } = useJsApiLoader({ googleMapsApiKey: apiKey });
  if (loadError) return <div className="error">Google Maps could not be loaded. Check your Google Maps API key.</div>;
  if (!isLoaded) return <div className="map-placeholder"><div>Loading Map</div><small>Connecting to Google Maps...</small></div>;
  return <div className="google-map-wrapper"><GoogleMap mapContainerStyle={mapContainerStyle} center={center} zoom={16} options={{streetViewControl:false,mapTypeControl:false,fullscreenControl:true,zoomControl:true}}><MarkerF position={center} title={title}/></GoogleMap></div>;
}

export default function ParentTracking({ collegeWeb = false }) {
  const request = useRef(null);
  const [children, setChildren] =
    useState([]);

  const [
    selectedChild,
    setSelectedChild,
  ] = useState(null);

  const [loc, setLoc] =
    useState(null);

  const [error, setError] =
    useState("");

  const [
    loadingLocation,
    setLoadingLocation,
  ] = useState(false);


  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";


  async function loadLocation(
    studentId
  ) {
    if (!studentId) return;

    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      setLoadingLocation(true);
      setError("");

      const { data } =
        await api.get(
          `/api/v1/parents/children/${studentId}/location`, {signal: controller.signal}
        );

      if (!controller.signal.aborted) setLoc(data);
    } catch (err) {
      if (controller.signal.aborted) return;
      setLoc(null);
      setError(
        err?.response?.data?.detail ||
          err.message ||
          "Unable to load location."
      );
    } finally {
      if (!controller.signal.aborted) setLoadingLocation(false);
    }
  }


  async function loadChildren() {
    try {
      setError("");

      const { data } =
        await api.get(
          "/api/v1/parents/children"
        );

      setChildren(data);

      if (data.length > 0) {
        setSelectedChild(
          data[0]
        );

        await loadLocation(
          data[0].id
        );
      }
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err.message ||
          "Unable to load children."
      );
    }
  }


  useEffect(() => {
    loadChildren();
    return () => request.current?.abort();
  }, []);


  /*
   * Refresh child location
   * every 15 seconds.
   */
  useEffect(() => {
    if (!selectedChild) return;

    const timer =
      setInterval(() => {
        loadLocation(
          selectedChild.id
        );
      }, 15000);

    return () =>
      clearInterval(timer);
  }, [selectedChild]);


  async function handleChildSelect(
    child
  ) {
    setSelectedChild(child);

    setLoc(null);

    await loadLocation(
      child.id
    );
  }


  const hasCoordinates =
    loc?.available &&
    typeof loc.latitude ===
      "number" &&
    typeof loc.longitude ===
      "number";


  const mapCenter =
    hasCoordinates
      ? {
          lat: loc.latitude,
          lng: loc.longitude,
        }
      : {
          lat: 16.5062,
          lng: 80.648,
        };


  function formatTime(
    date
  ) {
    if (!date) {
      return "Unknown";
    }

    try {
      return new Date(
        date
      ).toLocaleString();
    } catch {
      return date;
    }
  }


  return (
    <>
      {/* PAGE HEADER */}

      <div className="page-title flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex min-w-0 items-center gap-3"><MapPin size={24} className="shrink-0" aria-hidden="true"/><span>
            Child Live Tracking
          </span></h1>

          <p>
            Monitor only children
            linked to your parent
            account.
          </p>
        </div>

        <button
          className="secondary"
          type="button"
          onClick={() => {
            if (
              selectedChild
            ) {
              loadLocation(
                selectedChild.id
              );
            }
          }}
        >
          Refresh Location
        </button>
      </div>


      {/* ERROR */}

      {error && (
        <div className="error">
          {error}
        </div>
      )}


      <div className="tracking-grid min-w-0 gap-4 university:!grid university:!grid-cols-1 university:xl:!grid-cols-[minmax(0,1fr)_minmax(0,2fr)] university:!gap-4 school:!grid school:!grid-cols-1 school:xl:!grid-cols-[minmax(0,1fr)_minmax(0,2fr)] school:!gap-4 college:!grid college:!grid-cols-1 college:xl:!grid-cols-[minmax(0,1fr)_minmax(0,2fr)] college:!gap-4"><style>{`.college-web .tracking-grid{display:grid;grid-template-columns:minmax(220px,1fr) minmax(0,2fr);gap:14px;align-items:start}.college-web .tracking-grid>.panel{min-width:0;padding:16px}.college-web .tracking-grid .child-card{width:100%;text-align:start;overflow-wrap:anywhere;border-radius:10px}.college-web .tracking-grid .tracking-status-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:10px}.college-web .tracking-grid .google-map-wrapper{min-width:0;overflow:hidden;border-radius:12px}.college-web .tracking-grid .panel-title{flex-wrap:wrap;gap:8px}@media(max-width:800px){.college-web .tracking-grid{grid-template-columns:minmax(0,1fr)}}`}</style>

        {/* CHILD LIST */}

        <section className="panel university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">

          <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 school:!flex-wrap school:!gap-3 college:!flex-wrap college:!gap-3">
            <b>
              My Children
            </b>
          </div>


          {children.length ===
            0 && (
            <div className="readonly-note">
              No linked children
              found.
            </div>
          )}


          {children.map(
            (child) => {

              const active =
                selectedChild?.id ===
                child.id;

              return (
                <button
                  key={
                    child.id
                  }
                  type="button"
                  className={`child-card ${
                    active
                      ? "child-card-active"
                      : ""
                  }`}
                  onClick={() =>
                    handleChildSelect(
                      child
                    )
                  }
                >
                  <div className="avatar">
                    {child.name
                      ?.charAt(0)
                      ?.toUpperCase() ||
                      "S"}
                  </div>


                  <div>
                    <b>
                      {
                        child.name
                      }
                    </b>

                    <small>
                      {
                        child.relationship
                      }
                    </small>
                  </div>
                </button>
              );
            }
          )}

        </section>


        {/* TRACKING DETAILS */}

        <section className="panel university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">

          <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 school:!flex-wrap school:!gap-3 college:!flex-wrap college:!gap-3">
            <b>
              Current Safety
              Status
            </b>

            {loc?.available && (
              <span className="location-online">
                {Date.now()-Date.parse(loc.recorded_at)<90000 && Date.now()>=Date.parse(loc.recorded_at) ? "Recent fix" : "Last known location"}
              </span>
            )}
          </div>


          {loadingLocation && (
            <div className="readonly-note">
              Updating child
              location...
            </div>
          )}


          {!loadingLocation &&
          loc?.available ? (
            <>

              <h2>
                {loc.name}
              </h2>


              {/* STATUS CARDS */}

              <div className="tracking-status-grid min-w-0 gap-3">

                <div>
                  <small>
                    Status
                  </small>

                  <strong>
                    {
                      loc.status
                    }
                  </strong>
                </div>


                <div>
                  <small>
                    Tracking
                    Context
                  </small>

                  <strong>
                    {
                      loc.tracking_context
                    }
                  </strong>
                </div>


                <div>
                  <small>
                    GPS Accuracy
                  </small>

                  <strong>
                    {Number.isFinite(loc.accuracy)
                      ? `${Math.round(
                          loc.accuracy
                        )} m`
                      : "—"}
                  </strong>
                </div>

              </div>


              <p>
                <b>
                  Coordinates:
                </b>{" "}
                {
                  loc.latitude
                }
                ,{" "}
                {
                  loc.longitude
                }
              </p>


              <p>
                <b>
                  Last Updated:
                </b>{" "}
                {formatTime(
                  loc.recorded_at
                )}
              </p>


              {/* GOOGLE MAP */}

              {collegeWeb && !mapsApiKey ? (
                <div className="map-placeholder">
                  <div>Map preview unavailable</div>
                  <small>Configure a Google Maps API key to display live coordinates on the map.</small>
                </div>
              ) : (
                <GoogleTrackingMap apiKey={mapsApiKey} center={mapCenter} title={loc.name || "Student Location"}/>
              )}

            </>
          ) : (
            !loadingLocation && (
              <div className="readonly-note">

                Location is
                currently
                unavailable for
                this child.

              </div>
            )
          )}

        </section>

      </div>
    </>
  );
}
