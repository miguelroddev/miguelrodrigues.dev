// Orthographic projection of a sphere. Positive z faces the viewer.
(() => {
  const canvas = document.querySelector("#globe");
  const ctx = canvas.getContext("2d");
  const motion = document.querySelector("#motion");
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const radians = Math.PI / 180;
  const circle = 2 * Math.PI;
  let width, height, radius;
  let ocean, atmosphere, ink;
  let yaw = 15 * radians;
  let pitch = 23 * radians;
  let elapsed = 0;
  let paused = preference.matches;
  let visible = false;
  let drag = null;
  let frame = 0;
  let previous = 0;

  function vector(lat, lon) {
    const latitude = lat * radians;
    const longitude = lon * radians;
    const span = Math.cos(latitude);
    return [span * Math.sin(longitude), Math.sin(latitude), span * Math.cos(longitude)];
  }

  // Place dots at even distances along each latitude.
  const land = [];
  const step = 1.05;
  landRows.forEach((spans, row) => {
    const lat = -89 + row * step;
    const count = Math.round(360 * Math.cos(lat * radians) / step);
    for (let i = 0; i < spans.length; i += 2) {
      for (let col = spans[i]; col < spans[i + 1]; col++) {
        land.push(vector(lat, col / count * 360 - 180));
      }
    }
  });

  const lisbon = vector(38.72, -9.14);
  const destinations = [
    [40.7, -74], [64.1, -21.9], [60.2, 24.7], [25.2, 55.3],
    [-23.55, -46.6], [37.77, -122.4], [-33.9, 18.4], [6.5, 3.4],
    [51.5, -.12], [28.6, 77.2], [19.43, -99.1], [30, 31.2]
  ];
  const routes = destinations.map(([lat, lon]) => {
    const end = vector(lat, lon);
    const angle = Math.acos(lisbon.reduce((sum, value, i) => sum + value * end[i], 0));
    // Spherical interpolation along a great circle, with altitude at mid-route.
    return Array.from({ length: 151 }, (_, index) => {
      const t = index / 150;
      const lift = 1 + Math.min(.38, .05 + angle * .19) * Math.sin(Math.PI * t);
      const a = Math.sin((1 - t) * angle);
      const b = Math.sin(t * angle);
      return lisbon.map((value, i) => lift * (a * value + b * end[i]) / Math.sin(angle));
    });
  });
  const meridians = Array.from({ length: 12 }, (_, line) =>
    Array.from({ length: 121 }, (_, i) => vector(-90 + i * 3, line * 15))
  );
  const stars = Array.from({ length: 460 }, () => ({
    x: Math.random() - .5, y: Math.random() - .5,
    size: .3 + Math.random() * .85, brightness: Math.random()
  }));

  function gradient(x, y, size, stops) {
    const fill = ctx.createRadialGradient(x, y, 0, x, y, size);
    for (const [at, color] of stops) fill.addColorStop(at, color);
    return fill;
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    radius = Math.min(width * .386, height * .406);
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    atmosphere = gradient(0, 0, radius * 1.35, [
      [0, "#187dff"], [1 / 1.35, "#247dff9c"], [.77, "#176fff4a"],
      [.84, "#1556df20"], [1, "#1249c200"]
    ]);
    ocean = gradient(0, 0, radius, [
      [0, "#07152d"], [.62, "#071b3d"], [.85, "#0b2b5d"],
      [.955, "#12448b"], [.99, "#256bda"], [1, "#83cdff"]
    ]);
    ink = gradient(-radius * .38, -radius * .55, radius * 1.6, [
      [0, "#a9deff"], [.32, "#5eacff"], [.66, "#3781e7"], [1, "#184b99"]
    ]);
    draw();
  }

  function dot(x, y, size, color) {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, circle);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function beacon(x, y, size) {
    dot(x, y, size * 6, gradient(x, y, size * 6, [
      [0, "#efffff"], [.18, "#55baffd9"], [.46, "#1281ff75"], [1, "#006aff00"]
    ]));
    dot(x, y, size, "white");
  }

  function draw() {
    if (!radius) return;
    ctx.clearRect(-width / 2, -height / 2, width, height);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    function project([x, y, z]) {
      const depth = z * cy - x * sy;
      return [(x * cy + z * sy) * radius, (depth * sp - y * cp) * radius, depth * cp + y * sp];
    }

    for (const star of stars) {
      const fade = 1 - 2 * Math.hypot(star.x, star.y);
      if (fade <= 0) continue;
      ctx.globalAlpha = Math.min(1, fade * 4) * star.brightness * .8;
      dot(star.x * width, star.y * height, star.size, "#a6ceff");
    }
    ctx.globalAlpha = 1;
    dot(0, 0, radius * 1.35, atmosphere);
    dot(0, 0, radius, ocean);

    // Keep the grid faint enough that the land dots define the coastlines.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "#80b9ff20";
    ctx.lineWidth = .65;
    ctx.beginPath();
    for (let lat = -75; lat <= 75; lat += 15) {
      const y = -radius * Math.sin(lat * radians) * cp;
      const span = radius * Math.cos(lat * radians);
      ctx.moveTo(-span, y);
      ctx.ellipse(0, y, span, Math.abs(span * sp), 0, Math.PI, circle, sp > 0);
    }
    for (const line of meridians) {
      let drawing = false;
      for (const point of line) {
        const [x, y, z] = project(point);
        if (z > 0) {
          if (drawing) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        drawing = z > 0;
      }
    }
    ctx.stroke();
    ctx.beginPath();
    for (const [x, y, z] of land) {
      const depth = z * cy - x * sy;
      const facing = depth * cp + y * sp;
      if (facing <= 0) continue;
      const dx = (x * cy + z * sy) * radius;
      const dy = (depth * sp - y * cp) * radius;
      const size = radius * (.0025 + .0034 * facing);
      ctx.moveTo(dx + size, dy);
      ctx.arc(dx, dy, size, 0, circle);
    }
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.restore();

    routes.forEach((route, index) => {
      const head = Math.floor(((elapsed * .16 + index * .381) % 1) * route.length * 1.4);
      const tail = head - 34;
      let drawing = false;
      const trail = new Path2D();
      let light;
      ctx.beginPath();
      for (let i = 0; i < route.length; i++) {
        const [x, y, z] = project(route[i]);
        if (z < 0 && x * x + y * y < radius * radius) {
          drawing = false;
          continue;
        }
        if (drawing) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        if (i >= tail && i <= head) {
          if (i === tail || !drawing) trail.moveTo(x, y);
          else trail.lineTo(x, y);
          if (i === head) light = [x, y];
        }
        drawing = true;
      }
      ctx.strokeStyle = "#71bbffaa";
      ctx.lineWidth = 1;
      ctx.stroke();
      if (tail < route.length) {
        const [startX, startY] = project(route[Math.max(0, tail)]);
        const [endX, endY] = project(route[Math.min(head, route.length - 1)]);
        const streak = ctx.createLinearGradient(startX, startY, endX, endY);
        streak.addColorStop(0, "#63baff00");
        streak.addColorStop(1, "#d0f2ff");
        ctx.strokeStyle = streak;
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = Math.min(1, (route.length - tail) / 34);
        ctx.stroke(trail);
        ctx.globalAlpha = 1;
        if (light) beacon(...light, 1.7);
      }
      const [x, y, z] = project(route.at(-1));
      if (z > 0) beacon(x, y, 2.5);
    });
    const [x, y, z] = project(lisbon);
    if (z > 0) {
      beacon(x, y, 5);
      ctx.beginPath();
      ctx.arc(x, y, 11 + 2 * Math.sin(elapsed * 2), 0, circle);
      ctx.strokeStyle = "#b9e8ffcc";
      ctx.stroke();
    }
  }

  function animate(now) {
    if (now - previous >= 1000 / 32) {
      const dt = Math.min(.06, (now - previous) / 1000);
      previous = now;
      elapsed += dt;
      // A slow sweep keeps Lisbon and the transatlantic routes in view.
      yaw += Math.cos(elapsed * .09) * .023 * dt;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    motion.classList.toggle("stopped", paused);
    motion.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
    if (!paused && visible && !drag) frame = requestAnimationFrame(animate);
  }

  motion.hidden = false;
  motion.onclick = () => {
    paused = !paused;
    syncMotion();
  };
  preference.onchange = () => {
    paused = preference.matches;
    syncMotion();
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);

  function rotate(dx, dy) {
    yaw += dx;
    pitch = Math.max(-1.3, Math.min(1.3, pitch + dy));
    draw();
  }

  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = event;
    syncMotion();
  };
  canvas.onpointermove = event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    rotate((event.clientX - drag.clientX) / radius, (event.clientY - drag.clientY) / radius);
    drag = event;
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    syncMotion();
  };
  canvas.onkeydown = event => {
    const steps = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.15], ArrowDown: [0, .15] };
    if (steps[event.key]) {
      event.preventDefault();
      rotate(...steps[event.key]);
    }
  };
})();
