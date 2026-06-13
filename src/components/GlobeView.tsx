import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { Atlas } from '@/constants/theme';

export interface GlobePoint {
  id: string; // cluster id, or 'home'
  lat: number;
  lng: number;
  label: string;
  emoji: string;
  isHome?: boolean;
  sharingLocation?: boolean;
  count?: number; // number of friends in this cluster (badge shown when > 1)
}

export interface GlobeArc {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  thickness: number;
}

export interface GlobeData {
  points: GlobePoint[];
  arcs: GlobeArc[];
  focus?: { lat: number; lng: number };
}

export type GlobeStyle = 'earth' | 'lowpoly';

function buildHtml(initial: GlobeData, style: GlobeStyle): string {
  const json = JSON.stringify(initial);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    /* Stop the long-press from selecting the emoji / showing the iOS callout menu. */
    * {
      -webkit-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
    }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: ${Atlas.deepNavy}; overflow: hidden; }
    #globeViz { position: fixed; top: 0; left: 0; right: 0; bottom: 0; }
    .atlas-pin {
      position: relative;
      transform: translate(-50%, -50%);
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      width: 30px; height: 30px; border-radius: 50%;
      background: ${Atlas.softBlack};
      border: 2px solid ${Atlas.warmAmber};
      font-size: 16px; line-height: 1;
      box-shadow: 0 0 10px rgba(245, 158, 11, 0.5);
    }
    .atlas-badge {
      position: absolute; top: -6px; right: -6px;
      min-width: 16px; height: 16px; padding: 0 3px;
      border-radius: 8px; box-sizing: border-box;
      background: ${Atlas.warmAmber}; color: ${Atlas.deepNavy};
      font-size: 10px; font-weight: 700; line-height: 16px; text-align: center;
    }
    .atlas-pin.home {
      border-color: ${Atlas.signalBlue};
      box-shadow: 0 0 12px rgba(59, 130, 246, 0.7);
      width: 26px; height: 26px;
    }
    .atlas-pin.sharing { box-shadow: 0 0 16px rgba(245, 158, 11, 0.95); }
  </style>
  <script src="https://unpkg.com/three@0.158.0/build/three.min.js"></script>
  <script src="https://unpkg.com/globe.gl@2.34.4/dist/globe.gl.min.js"></script>
</head>
<body>
  <div id="globeViz"></div>

  <script id="atlasVert" type="x-shader/x-vertex">
    varying vec3 vNormal;
    varying vec2 vUv;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  </script>

  <script id="atlasFrag" type="x-shader/x-fragment">
    #define PI 3.141592653589793
    uniform sampler2D dayTexture;
    uniform sampler2D nightTexture;
    uniform vec2 sunPosition;
    uniform vec2 globeRotation;
    varying vec3 vNormal;
    varying vec2 vUv;

    float toRad(in float a) { return a * PI / 180.0; }

    vec3 Polar2Cartesian(in vec2 c) { // [lng, lat]
      float theta = toRad(90.0 - c.x);
      float phi = toRad(90.0 - c.y);
      return vec3(sin(phi) * cos(theta), cos(phi), sin(phi) * sin(theta));
    }

    void main() {
      float invLon = toRad(globeRotation.x);
      float invLat = -toRad(globeRotation.y);
      mat3 rotX = mat3(1, 0, 0, 0, cos(invLat), -sin(invLat), 0, sin(invLat), cos(invLat));
      mat3 rotY = mat3(cos(invLon), 0, sin(invLon), 0, 1, 0, -sin(invLon), 0, cos(invLon));
      vec3 rotatedSunDirection = rotX * rotY * Polar2Cartesian(sunPosition);
      float intensity = dot(normalize(vNormal), normalize(rotatedSunDirection));
      vec4 dayColor = texture2D(dayTexture, vUv);
      vec4 nightColor = texture2D(nightTexture, vUv);
      nightColor.rgb *= 2.1; // brighten city lights on the dark side
      float blendFactor = smoothstep(-0.15, 0.15, intensity);
      gl_FragColor = mix(nightColor, dayColor, blendFactor);
    }
  </script>

  <script>
    var world = null;
    var resumeTimer = null;
    var lastFocus = null;
    var dayNightMaterial = null;
    var ZOOM_ALT = 0.75; // regional zoom level when focusing a pin
    var STYLE = '${style}'; // 'earth' | 'lowpoly'

    var DAY_TEX = 'https://unpkg.com/three-globe@2.31.0/example/img/earth-blue-marble.jpg';
    var NIGHT_TEX = 'https://unpkg.com/three-globe@2.31.0/example/img/earth-night.jpg';
    var COUNTRIES_URL = 'https://unpkg.com/globe.gl@2.34.4/example/datasets/ne_110m_admin_0_countries.geojson';

    function post(obj) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify(obj));
      }
    }

    // Subsolar point [lng, lat] — where the sun is overhead right now. Derives the
    // day/night terminator from real time of day (longitude) and season (declination).
    // Approximate: ignores the equation of time (~<1° error), fine visually.
    function subsolar(ms) {
      var d = new Date(ms);
      var yearStart = Date.UTC(d.getUTCFullYear(), 0, 0);
      var dayOfYear = (ms - yearStart) / 86400000;
      var declination = -23.44 * Math.cos((2 * Math.PI / 365) * (dayOfYear + 10));
      var utcHours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
      var longitude = -15 * (utcHours - 12);
      return [longitude, declination];
    }

    function updateSun() {
      if (!dayNightMaterial) return;
      var s = subsolar(Date.now());
      dayNightMaterial.uniforms.sunPosition.value.set(s[0], s[1]);
    }

    // Replace the globe material with a shader that blends a day texture and a night
    // (city-lights) texture along the real terminator.
    function setupDayNight() {
      if (typeof THREE === 'undefined') return; // graceful fallback: plain day texture
      var loader = new THREE.TextureLoader();
      dayNightMaterial = new THREE.ShaderMaterial({
        uniforms: {
          dayTexture: { value: loader.load(DAY_TEX) },
          nightTexture: { value: loader.load(NIGHT_TEX) },
          sunPosition: { value: new THREE.Vector2() },
          globeRotation: { value: new THREE.Vector2() },
        },
        vertexShader: document.getElementById('atlasVert').textContent,
        fragmentShader: document.getElementById('atlasFrag').textContent,
      });
      world.globeMaterial(dayNightMaterial);
      updateSun();
      setInterval(updateSun, 60000); // advance the terminator every minute
    }

    // --- Low-poly day/night style ------------------------------------------
    var lpOcean = null, lpSun = null;

    // Major cities for the night-side glow (lat, lng).
    var CITIES = [
      // North America
      { lat: 40.71, lng: -74.0 }, { lat: 34.05, lng: -118.24 }, { lat: 37.77, lng: -122.42 },
      { lat: 41.88, lng: -87.63 }, { lat: 29.76, lng: -95.37 }, { lat: 25.76, lng: -80.19 },
      { lat: 47.61, lng: -122.33 }, { lat: 39.74, lng: -104.99 }, { lat: 33.75, lng: -84.39 },
      { lat: 42.36, lng: -71.06 }, { lat: 38.91, lng: -77.04 }, { lat: 36.17, lng: -115.14 },
      { lat: 43.65, lng: -79.38 }, { lat: 45.5, lng: -73.57 }, { lat: 49.28, lng: -123.12 },
      { lat: 19.43, lng: -99.13 }, { lat: 20.66, lng: -103.35 }, { lat: 25.69, lng: -100.32 },
      { lat: 23.13, lng: -82.38 }, { lat: 8.98, lng: -79.52 },
      // South America
      { lat: 4.71, lng: -74.07 }, { lat: -12.05, lng: -77.04 }, { lat: -33.45, lng: -70.67 },
      { lat: -34.6, lng: -58.38 }, { lat: -23.55, lng: -46.63 }, { lat: -22.91, lng: -43.17 },
      { lat: -15.79, lng: -47.88 }, { lat: 10.48, lng: -66.9 }, { lat: -0.18, lng: -78.47 },
      { lat: -34.9, lng: -56.16 },
      // Europe
      { lat: 51.51, lng: -0.13 }, { lat: 48.85, lng: 2.35 }, { lat: 40.42, lng: -3.7 },
      { lat: 41.39, lng: 2.17 }, { lat: 38.72, lng: -9.14 }, { lat: 52.52, lng: 13.4 },
      { lat: 48.14, lng: 11.58 }, { lat: 41.9, lng: 12.5 }, { lat: 45.46, lng: 9.19 },
      { lat: 52.37, lng: 4.9 }, { lat: 50.85, lng: 4.35 }, { lat: 48.21, lng: 16.37 },
      { lat: 47.37, lng: 8.54 }, { lat: 50.08, lng: 14.44 }, { lat: 52.23, lng: 21.01 },
      { lat: 59.33, lng: 18.06 }, { lat: 59.91, lng: 10.75 }, { lat: 55.68, lng: 12.57 },
      { lat: 60.17, lng: 24.94 }, { lat: 53.35, lng: -6.26 }, { lat: 37.98, lng: 23.73 },
      { lat: 47.5, lng: 19.04 }, { lat: 55.76, lng: 37.62 }, { lat: 59.93, lng: 30.34 },
      { lat: 50.45, lng: 30.52 }, { lat: 41.01, lng: 28.98 },
      // Africa & Middle East
      { lat: 30.04, lng: 31.24 }, { lat: 6.52, lng: 3.38 }, { lat: -1.29, lng: 36.82 },
      { lat: -26.2, lng: 28.05 }, { lat: -33.92, lng: 18.42 }, { lat: 33.57, lng: -7.59 },
      { lat: 5.6, lng: -0.19 }, { lat: 9.03, lng: 38.74 }, { lat: -6.79, lng: 39.21 },
      { lat: 36.81, lng: 10.18 }, { lat: 36.75, lng: 3.06 }, { lat: 25.2, lng: 55.27 },
      { lat: 24.71, lng: 46.68 }, { lat: 32.08, lng: 34.78 }, { lat: 25.29, lng: 51.53 },
      { lat: 35.69, lng: 51.39 }, { lat: 33.31, lng: 44.36 },
      // South & Southeast Asia
      { lat: 28.61, lng: 77.21 }, { lat: 19.08, lng: 72.88 }, { lat: 12.97, lng: 77.59 },
      { lat: 22.57, lng: 88.36 }, { lat: 13.08, lng: 80.27 }, { lat: 24.86, lng: 67.01 },
      { lat: 23.81, lng: 90.41 }, { lat: 13.76, lng: 100.5 }, { lat: 1.35, lng: 103.82 },
      { lat: 3.14, lng: 101.69 }, { lat: -6.21, lng: 106.85 }, { lat: 14.6, lng: 120.98 },
      { lat: 10.82, lng: 106.63 }, { lat: 21.03, lng: 105.85 },
      // East Asia
      { lat: 39.9, lng: 116.4 }, { lat: 31.23, lng: 121.47 }, { lat: 23.13, lng: 113.26 },
      { lat: 22.54, lng: 114.06 }, { lat: 22.32, lng: 114.17 }, { lat: 30.57, lng: 104.07 },
      { lat: 37.57, lng: 126.98 }, { lat: 35.18, lng: 129.08 }, { lat: 35.68, lng: 139.69 },
      { lat: 34.69, lng: 135.5 }, { lat: 25.03, lng: 121.57 },
      // Oceania
      { lat: -33.87, lng: 151.21 }, { lat: -37.81, lng: 144.96 }, { lat: -27.47, lng: 153.03 },
      { lat: -31.95, lng: 115.86 }, { lat: -36.85, lng: 174.76 },
    ];

    function subsolarDir() {
      var s = subsolar(Date.now()); // [lng, lat]
      return world.getCoords(s[1], s[0], 0);
    }

    // True where the surface point currently faces away from the sun.
    function isNight(lat, lng) {
      var sun = subsolarDir();
      var c = world.getCoords(lat, lng, 0);
      return (c.x * sun.x + c.y * sun.y + c.z * sun.z) < 0;
    }

    function updateLpSun() {
      if (!lpSun) return;
      var s = subsolar(Date.now());
      var c = world.getCoords(s[1], s[0], 1.5);
      lpSun.position.set(c.x, c.y, c.z); // directional light aimed at globe center
    }

    function updateCityLights() {
      for (var i = 0; i < CITIES.length; i++) {
        if (CITIES[i].__obj) CITIES[i].__obj.visible = isNight(CITIES[i].lat, CITIES[i].lng);
      }
    }

    // Raised green country polygons over the faceted ocean.
    function loadLandPolygons() {
      fetch(COUNTRIES_URL)
        .then(function (r) { return r.json(); })
        .then(function (geo) {
          var feats = (geo.features || []).filter(function (f) {
            return f.properties && f.properties.ISO_A2 !== 'AQ'; // skip Antarctica clutter
          });
          world
            .polygonsData(feats)
            .polygonAltitude(0.013)
            .polygonCapColor(function () { return '#43b35f'; })
            .polygonSideColor(function () { return '#2c7d42'; })
            .polygonStrokeColor(function () { return '#2c7d42'; });
        })
        .catch(function (e) { post({ type: 'error', message: 'countries: ' + String(e) }); });
    }

    function setupLowPoly() {
      if (typeof THREE === 'undefined') return;
      var R = world.getGlobeRadius(); // match globe.gl exactly so framing/pins align
      world.showGlobe(false); // hide the default smooth sphere; we draw our own

      // Faceted low-poly ocean (flat shading shows the triangles).
      lpOcean = new THREE.Mesh(
        new THREE.IcosahedronGeometry(R, 4),
        new THREE.MeshPhongMaterial({ color: 0x2f8fcf, flatShading: true, shininess: 6, specular: 0x123247 }),
      );
      world.scene().add(lpOcean);

      // Own lights so there's a genuinely lit side and dark side (real day/night).
      // Dim ambient + strong sun => the night side falls clearly dark.
      var amb = new THREE.AmbientLight(0xffffff, 0.13);
      lpSun = new THREE.DirectionalLight(0xffffff, 4.4);
      world.lights([amb, lpSun]);
      world.scene().add(lpSun.target); // aim the sun at the globe center (origin)

      // City lights: glowing dot + soft halo, shown only where it's currently night.
      var cityGeo = new THREE.SphereGeometry(R * 0.015, 6, 6);
      var cityMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });
      var haloGeo = new THREE.SphereGeometry(R * 0.032, 8, 8);
      var haloMat = new THREE.MeshBasicMaterial({ color: 0xffcf6e, transparent: true, opacity: 0.3 });
      world
        .customLayerData(CITIES)
        .customThreeObject(function (d) {
          var core = new THREE.Mesh(cityGeo, cityMat);
          core.add(new THREE.Mesh(haloGeo, haloMat));
          d.__obj = core;
          return core;
        })
        .customThreeObjectUpdate(function (obj, d) {
          var c = world.getCoords(d.lat, d.lng, 0.02);
          obj.position.set(c.x, c.y, c.z);
          obj.visible = isNight(d.lat, d.lng);
        });

      updateLpSun();
      setInterval(function () { updateLpSun(); updateCityLights(); }, 60000);
    }

    // Stop the spin, zoom into the pin's region, then report its screen position
    // back to RN so a connector line can be drawn to the info panel.
    function focusPin(d) {
      if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
      world.controls().autoRotate = false;
      world.pointOfView({ lat: d.lat, lng: d.lng, altitude: ZOOM_ALT }, 1000);
      setTimeout(function () {
        var c = world.getScreenCoords(d.lat, d.lng, 0.01);
        if (c) post({ type: 'pinAnchor', id: d.id, x: c.x, y: c.y });
      }, 1050);
    }

    function makePin(d) {
      var el = document.createElement('div');
      el.className = 'atlas-pin' + (d.isHome ? ' home' : '') + (d.sharingLocation ? ' sharing' : '');
      el.textContent = d.emoji;
      el.title = d.label;
      el.style.pointerEvents = 'auto';
      if (d.isHome) return el;

      if (d.count && d.count > 1) {
        var badge = document.createElement('div');
        badge.className = 'atlas-badge';
        badge.textContent = String(d.count);
        el.appendChild(badge);
      }

      // Long press (420ms) -> zoom in + open the people list. A plain tap does nothing.
      var timer = null;
      function startPress() {
        timer = setTimeout(function () {
          focusPin(d);
          post({ type: 'pinLongPress', id: d.id });
        }, 420);
      }
      function cancelPress() { if (timer) { clearTimeout(timer); timer = null; } }

      el.addEventListener('touchstart', startPress, { passive: true });
      el.addEventListener('touchend', cancelPress);
      el.addEventListener('touchmove', cancelPress, { passive: true });
      el.addEventListener('touchcancel', cancelPress);
      el.addEventListener('mousedown', startPress);
      el.addEventListener('mouseup', cancelPress);
      el.addEventListener('mouseleave', cancelPress);
      return el;
    }

    function initGlobe() {
      world = Globe()(document.getElementById('globeViz'))
        .backgroundColor('${Atlas.deepNavy}')
        .atmosphereColor('${Atlas.signalBlue}')
        .atmosphereAltitude(0.2)
        .htmlElementsData([])
        .htmlLat('lat').htmlLng('lng').htmlAltitude(0.01)
        .htmlElement(makePin)
        .arcsData([])
        .arcStartLat('startLat').arcStartLng('startLng')
        .arcEndLat('endLat').arcEndLng('endLng')
        .arcColor(function () { return ['rgba(59,130,246,0.08)', 'rgba(59,130,246,0.85)']; })
        .arcStroke(function (d) { return d.thickness; })
        .arcAltitudeAutoScale(0.45)
        .arcDashLength(0.45)
        .arcDashGap(0.2)
        .arcDashAnimateTime(3500)
        .ringsData([])
        .ringColor(function () { return function (t) { return 'rgba(245,158,11,' + (1 - t) + ')'; }; })
        .ringMaxRadius(4)
        .ringPropagationSpeed(2)
        .ringRepeatPeriod(1200);

      if (STYLE === 'lowpoly') {
        // Faceted low-poly earth with day/night shading + night-side city lights.
        setupLowPoly();
        loadLandPolygons();
      } else {
        // Realistic earth with a real-time day/night terminator + city lights.
        world.globeImageUrl(DAY_TEX).onZoom(function (pov) {
          if (dayNightMaterial) dayNightMaterial.uniforms.globeRotation.value.set(pov.lng, pov.lat);
        });
        setupDayNight();
      }

      // Match the canvas to the actual viewport so the globe is centered, not anchored.
      world.width(window.innerWidth).height(window.innerHeight);

      var controls = world.controls();
      controls.autoRotate = true; // spin on its polar axis from the start, like Earth
      controls.autoRotateSpeed = 0.8;
      controls.enableZoom = true;
      controls.minDistance = 180;
      controls.maxDistance = 900;

      // Pause the spin while the user is interacting, then gently resume (spec §7.2).
      // Touching the globe also dismisses any open info panel.
      controls.addEventListener('start', function () {
        controls.autoRotate = false;
        if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
        post({ type: 'dismissInfo' });
      });
      controls.addEventListener('end', function () {
        if (resumeTimer) clearTimeout(resumeTimer);
        resumeTimer = setTimeout(function () { controls.autoRotate = true; }, 4000);
      });

      window.addEventListener('resize', function () {
        if (!world) return;
        world.width(window.innerWidth).height(window.innerHeight);
        var pov = world.pointOfView();
        world.pointOfView({ lat: pov.lat, lng: pov.lng, altitude: fitAltitude() }, 0);
      });

      // The WebView's final size may not be known at boot (especially on a fast,
      // cached remount like toggling styles). Re-measure and re-fit whenever the
      // globe element's box is actually laid out / changes, until the user grabs it.
      if (typeof ResizeObserver !== 'undefined') {
        var ro = new ResizeObserver(function () {
          if (!world) return;
          world.width(window.innerWidth).height(window.innerHeight);
          if (lastFocus && world.controls().autoRotate) {
            world.pointOfView(
              { lat: lastFocus.lat, lng: lastFocus.lng, altitude: fitAltitude() },
              0,
            );
          }
        });
        ro.observe(document.getElementById('globeViz'));
      }
    }

    // Camera altitude at which the entire globe is visible for the current aspect
    // ratio. Read width/height straight from the viewport (the camera's own aspect
    // can be stale at first paint), and let the tighter of the horizontal/vertical
    // FOV govern the fit so the globe is never clipped on a tall portrait screen.
    function fitAltitude() {
      var w = window.innerWidth || 1;
      var h = window.innerHeight || 1;
      var aspect = w / h;
      var vHalf = ((world.camera().fov * Math.PI) / 180) / 2;
      var hHalf = Math.atan(Math.tan(vHalf) * aspect);
      var half = Math.min(vHalf, hHalf);
      var margin = 1.2; // breathing room so the globe isn't edge-to-edge
      return margin / Math.sin(half) - 1;
    }

    window.atlasRender = function (data) {
      if (!world) initGlobe();
      world.htmlElementsData(data.points || []);
      world.arcsData(data.arcs || []);
      world.ringsData((data.points || []).filter(function (p) { return p.sharingLocation; }));
      if (data.focus) {
        lastFocus = data.focus;
        world.pointOfView({ lat: data.focus.lat, lng: data.focus.lng, altitude: fitAltitude() }, 800);
      }
    };

    // Zoom/pan back to the overview (used when the info panel is explicitly closed).
    window.resetView = function () {
      if (!world || !lastFocus) return;
      world.controls().autoRotate = false;
      world.pointOfView({ lat: lastFocus.lat, lng: lastFocus.lng, altitude: fitAltitude() }, 800);
    };

    // Wait until the page is fully laid out before measuring, so the globe sizes to
    // the real viewport and sits centered instead of being anchored to the top.
    function boot() {
      try {
        initGlobe();
        window.atlasRender(${json});
        post({ type: 'ready' });
      } catch (e) {
        post({ type: 'error', message: String(e) });
      }
    }
    if (document.readyState === 'complete') {
      requestAnimationFrame(boot);
    } else {
      window.addEventListener('load', function () { requestAnimationFrame(boot); });
    }
  </script>
</body>
</html>`;
}

export function GlobeView({
  data,
  onPinLongPress,
  onPinAnchor,
  onGlobeInteract,
  resetToken = 0,
  globeStyle = 'earth',
}: {
  data: GlobeData;
  onPinLongPress?: (clusterId: string) => void;
  onPinAnchor?: (friendshipId: string, x: number, y: number) => void;
  onGlobeInteract?: () => void;
  /** Bump this to animate the globe back to the overview (zoom out). */
  resetToken?: number;
  /** Visual style of the globe; changing it remounts the WebView. */
  globeStyle?: GlobeStyle;
}) {
  const webRef = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  // Freeze the HTML per style; switching styles rebuilds and remounts the WebView.
  const initialData = useRef(data);
  const html = useMemo(() => buildHtml(initialData.current, globeStyle), [globeStyle]);

  // A new style means a fresh WebView — wait for its own 'ready' before injecting.
  useEffect(() => {
    setReady(false);
  }, [globeStyle]);

  const dataKey = useMemo(
    () => JSON.stringify({ p: data.points, a: data.arcs, f: data.focus }),
    [data],
  );

  useEffect(() => {
    if (!ready) return;
    webRef.current?.injectJavaScript(
      `window.atlasRender(${JSON.stringify(data)}); true;`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey, ready]);

  useEffect(() => {
    if (!ready || resetToken === 0) return;
    webRef.current?.injectJavaScript('window.resetView && window.resetView(); true;');
  }, [resetToken, ready]);

  const handleMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'ready') setReady(true);
      else if (msg.type === 'pinLongPress' && msg.id) onPinLongPress?.(msg.id);
      else if (msg.type === 'pinAnchor' && msg.id) onPinAnchor?.(msg.id, msg.x, msg.y);
      else if (msg.type === 'dismissInfo') onGlobeInteract?.();
    } catch {
      // ignore malformed messages
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        key={globeStyle}
        ref={webRef}
        originWhitelist={['*']}
        source={{ html }}
        style={styles.web}
        containerStyle={styles.web}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        bounces={false}
        onMessage={handleMessage}
        // Keep the navy background while the globe bundle loads.
        renderLoading={() => <View style={styles.web} />}
        startInLoadingState
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Atlas.deepNavy },
  web: { flex: 1, backgroundColor: Atlas.deepNavy },
});
