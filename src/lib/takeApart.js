// Draws a cut-out photo as thousands of small tiles on a canvas. The right edge keeps coming
// apart, the mouse knocks tiles loose, and scrolling away takes the whole picture to pieces.
// Returns a function that stops it, or null when the browser cannot draw it: then the photo stays.

const vertexShader = `
precision highp float;
attribute vec4 tile;        // column, row, corner (0 to 3), layer
uniform vec2 grid;
uniform vec4 photo;         // left, top, width, height on the canvas, in CSS pixels
uniform vec2 canvas;
uniform vec2 mouse;
uniform vec2 push;          // how the mouse moved just now
uniform float time, open, away;
varying vec2 uv;
varying vec4 tint;

float random(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 corner = vec2(mod(tile.z, 2.0), floor(tile.z / 2.0));
  vec2 middle = (tile.xy + 0.5) / grid;
  float a = random(tile.xy + 1.7 + tile.w * 31.0);
  float b = random(tile.yx + 5.1 + tile.w * 17.0);
  float c = random(tile.xy * 1.3 + 9.2 + tile.w * 7.0);
  uv = (tile.xy + corner) / grid;

  vec2 place = photo.xy + middle * photo.zw;
  vec2 size = photo.zw / grid;
  float scale = 1.0;
  float turn = 0.0;
  tint = vec4(0.0);

  // the part that is coming apart: the back of the head and the shoulder, never the eyes
  float edge = smoothstep(0.66, 0.84, middle.x + (b - 0.5) * 0.12);
  float loose = clamp(edge * 0.62 * open + away * 1.25, 0.0, 1.0);
  bool flies = a < loose;
  // these are extra copies and leave no hole, so they may start further in
  if (tile.w > 0.5) flies = a < smoothstep(0.6, 0.9, middle.x + (b - 0.5) * 0.12) * 0.5 * open * (1.0 - away);

  if (flies) {
    float life = fract(time * (0.045 + 0.06 * b) + c);
    life = mix(life, 1.0, away * 0.55);
    float out_ = life * (0.35 + 0.65 * life);
    place += out_ * vec2(photo.z * (0.24 + 0.5 * b), photo.w * (c - 0.62) * 0.5);
    place.y += sin(time * 0.7 + a * 40.0) * 7.0 * life;
    turn = life * (b - 0.5) * 5.0;
    scale = (1.0 - life) * (0.8 + 1.5 * c * smoothstep(0.0, 0.25, life));
    vec3 paint = b < 0.52 ? vec3(0.18, 0.31, 1.0) : b < 0.84 ? vec3(1.0, 0.42, 0.24) : vec3(0.87, 0.92, 1.0);
    tint = vec4(paint, smoothstep(0.03, 0.3, life));
  } else if (tile.w > 0.5) {
    scale = 0.0;
  }

  vec2 from = place - mouse;
  float near = 1.0 - smoothstep(0.0, photo.z * 0.2, length(from));
  float force = near * near * min(length(push) / 26.0, 1.0);
  place += (normalize(from + 0.001) * (30.0 + 100.0 * a) + push * (0.6 + 1.6 * b)) * force;
  turn += force * (a - 0.5) * 5.0;
  scale *= 1.0 - 0.4 * force * c;

  vec2 q = (corner - 0.5) * size * scale;
  q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q;
  vec2 at = (place + q) / canvas * 2.0 - 1.0;
  gl_Position = vec4(at.x, -at.y, 0.0, 1.0);
}`;

const fragmentShader = `
precision mediump float;
uniform sampler2D picture;
varying vec2 uv;
varying vec4 tint;
void main() {
  vec4 c = texture2D(picture, uv);
  gl_FragColor = vec4(mix(c.rgb, tint.rgb * c.a, tint.a), c.a);
}`;

const compile = (gl) => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

export const takeApart = (canvas, img) => {
    const gl = canvas.getContext?.('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
    const program = gl && compile(gl);
    if (!program) return null;

    const columns = canvas.clientWidth < 864 ? 64 : 96;
    const rows = Math.round((columns * img.naturalHeight) / img.naturalWidth);
    const tiles = [];
    for (let layer = 0; layer < 2; layer++)
        for (let y = 0; y < rows; y++)
            // the second layer only adds loose tiles, so it needs the right side alone
            for (let x = layer ? Math.floor(columns * 0.6) : 0; x < columns; x++)
                for (const corner of [0, 1, 2, 2, 1, 3]) tiles.push(x, y, corner, layer);

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tiles), gl.STATIC_DRAW);
    const tile = gl.getAttribLocation(program, 'tile');
    gl.enableVertexAttribArray(tile);
    gl.vertexAttribPointer(tile, 4, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const uniform = Object.fromEntries(
        ['grid', 'photo', 'canvas', 'mouse', 'push', 'time', 'open', 'away'].map((name) => [
            name,
            gl.getUniformLocation(program, name),
        ])
    );
    gl.uniform2f(uniform.grid, columns, rows);

    const measure = () => {
        const sharp = Math.min(window.devicePixelRatio, 2);
        const frame = canvas.getBoundingClientRect();
        const photo = img.getBoundingClientRect();
        canvas.width = Math.round(frame.width * sharp);
        canvas.height = Math.round(frame.height * sharp);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uniform.canvas, frame.width, frame.height);
        gl.uniform4f(uniform.photo, photo.left - frame.left, photo.top - frame.top, photo.width, photo.height);
    };

    const mouse = { x: -9999, y: -9999, dx: 0, dy: 0 };
    const onPointerMove = ({ clientX, clientY, movementX, movementY }) => {
        const { left, top } = canvas.getBoundingClientRect();
        mouse.x = clientX - left;
        mouse.y = clientY - top;
        mouse.dx += (movementX - mouse.dx) * 0.35;
        mouse.dy += (movementY - mouse.dy) * 0.35;
    };

    let frame = 0;
    let started = null;
    let last = 0;
    let pace = 17; // ms per frame, smoothed
    let drawn = 0;
    const draw = (now) => {
        started ??= now;
        // a pause (another tab, scrolled away) is not slowness
        if (now - last < 500) pace += (now - last - pace) * 0.06;
        last = now;
        if (++drawn > 100 && pace > 50) {
            giveUp();
            return;
        }
        const time = (now - started) / 1000;
        // once the mouse rests, the tiles go home
        mouse.dx *= 0.955;
        mouse.dy *= 0.955;
        gl.uniform1f(uniform.time, time);
        gl.uniform1f(uniform.open, Math.min(time / 1.6, 1) ** 2);
        gl.uniform1f(uniform.away, Math.min(Math.max(window.scrollY / canvas.clientHeight - 0.08, 0) * 1.2, 1));
        gl.uniform2f(uniform.mouse, mouse.x, mouse.y);
        gl.uniform2f(uniform.push, mouse.dx, mouse.dy);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, tiles.length / 4);
        img.style.opacity = 0; // the tiles have taken its place
        frame = requestAnimationFrame(draw);
    };

    const pause = () => cancelAnimationFrame(frame);
    const seen = new IntersectionObserver(([{ isIntersecting }]) => {
        pause();
        if (isIntersecting) frame = requestAnimationFrame(draw);
    });
    const size = new ResizeObserver(measure);
    const stop = () => {
        pause();
        seen.disconnect();
        size.disconnect();
        window.removeEventListener('pointermove', onPointerMove);
        img.style.opacity = '';
    };

    const giveUp = () => {
        stop();
        canvas.hidden = true;
    };

    measure();
    seen.observe(canvas);
    size.observe(canvas);
    size.observe(img);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('webglcontextlost', giveUp);
    return stop;
};
