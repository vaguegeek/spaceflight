"use strict";

var canvas;
var gl;

var numTimesToSubdivide = 3;

var index = 0;

var pointsArray = [];
var normalsArray = [];
var heightsArray = [];


var near = -10;
var far = 10;
var radius = 1.5;
var theta = 0.0;
var phi = 0.0;
var dr = 5.0 * Math.PI / 180.0;

var left = -3.0;
var right = 3.0;
var ytop = 3.0;
var bottom = -3.0;

var va = vec4(0.0, 0.0, -1.0, 1);
var vb = vec4(0.0, 0.942809, 0.333333, 1);
var vc = vec4(-0.816497, -0.471405, 0.333333, 1);
var vd = vec4(0.816497, -0.471405, 0.333333, 1);

var lightPosition = vec4(1.0, 1.0, 1.0, 0.0);
var lightAmbient = vec4(0.2, 0.2, 0.2, 1.0);
var lightDiffuse = vec4(1.0, 1.0, 1.0, 1.0);
var lightSpecular = vec4(1.0, 1.0, 1.0, 1.0);

var materialAmbient = vec4(1.0, 1.0, 1.0, 1.0);
var materialDiffuse = vec4(1.0, 1.0, 1.0, 1.0);
var materialSpecular = vec4(1.0, 1.0, 1.0, 1.0);
var materialShininess = 20.0;

var ctm;
var ambientColor, diffuseColor, specularColor;

var modelViewMatrix, projectionMatrix;
var modelViewMatrixLoc, projectionMatrixLoc;

var normalMatrix, normalMatrixLoc;

var eye;
var at = vec3(0.0, 0.0, 0.0);
var up = vec3(0.0, 1.0, 0.0);

var step = 2;
var spin = 1.0;
var k = 0.08;
var heightData, heightW, heightH;

var starsArray = [];
var numStars = 1000;
var speed = 0.1;
var sBuffer;
var starProgram;
var program;

var keys = {};
var halfW, halfH;
var toastTimer;

var camPos = vec3(0, 10, 80);
var nBuffer;
var hBuffer;
var vBuffer;

var ringPoints = [], ringNormals = [], ringHeights = [];
var rvBuffer, rnBuffer, rhBuffer;
var isSmoothLoc, stripeLoc;

var planets = [
    // 태양
    { size: 3.0, orbit: 0, angle: 0, orbitSpeed: 0, color: vec4(1.0, 0.8, 0.3, 1.0), isEarth: 0, isSun: 1, smooth: 1, stripe: 0, tilt: 0, ring: false },
    // 수성
    { size: 0.3, orbit: 8, angle: 45, orbitSpeed: 0.9, color: vec4(0.60, 0.58, 0.55, 1.0), isEarth: 0, isSun: 0, smooth: 1, stripe: 0, tilt: 0, ring: false },
    // 금성
    { size: 0.48, orbit: 11, angle: 135, orbitSpeed: 0.7, color: vec4(0.95, 0.85, 0.60, 1.0), isEarth: 0, isSun: 0, smooth: 1, stripe: 0, tilt: 0, ring: false },
    // 지구
    { size: 0.5, orbit: 14, angle: 0, orbitSpeed: 0.5, color: vec4(1.0, 1.0, 1.0, 1.0), isEarth: 1, isSun: 0, smooth: 0, stripe: 0, tilt: 23, ring: false },
    // 화성
    { size: 0.35, orbit: 18, angle: 225, orbitSpeed: 0.4, color: vec4(0.80, 0.35, 0.20, 1.0), isEarth: 0, isSun: 0, smooth: 1, stripe: 0, tilt: 25, ring: false },
    // 목성
    { size: 1.5, orbit: 25, angle: 90, orbitSpeed: 0.3, color: vec4(0.85, 0.65, 0.45, 1.0), isEarth: 0, isSun: 0, smooth: 1, stripe: 1.0, tilt: 3, ring: false },
    // 토성
    { size: 1.2, orbit: 38, angle: 180, orbitSpeed: 0.2, color: vec4(0.90, 0.80, 0.55, 1.0), isEarth: 0, isSun: 0, smooth: 1, stripe: 0.5, tilt: 27, ring: true },
    // 천왕성
    { size: 0.8, orbit: 50, angle: 270, orbitSpeed: 0.12, color: vec4(0.55, 0.85, 0.90, 1.0), isEarth: 0, isSun: 0, smooth: 1, stripe: 0.1, tilt: 98, ring: false },
    // 해왕성
    { size: 0.78, orbit: 62, angle: 315, orbitSpeed: 0.06, color: vec4(0.25, 0.40, 0.90, 1.0), isEarth: 0, isSun: 0, smooth: 1, stripe: 0.15, tilt: 28, ring: false }
];
var planetColorLoc, isEarthLoc, isSunLoc;

var names = ["태양", "수성", "금성", "지구", "화성", "목성", "토성", "천왕성", "해왕성"];
var realOrbits = [0, 250, 466, 645, 982, 3356, 6172, 12358, 19461];
var realSizes = [3.0, 0.0105, 0.026, 0.0275, 0.0146, 0.301, 0.251, 0.109, 0.106];
var realScale = false;

var startPos = vec3(0, 10, 80);
var flashTimer;

var warpTarget = 3;
var warping = false;
var warpT = 0;
var warpFrom;
var lBuffer;
var linesArray = [];

function triangle(a, b, c) {

    pointsArray.push(a);
    pointsArray.push(b);
    pointsArray.push(c);

    var n = normalize(cross(subtract(b, a), subtract(c, a)));

    // normals are vectors

    normalsArray.push(n[0], n[1], n[2], 0.0);
    normalsArray.push(n[0], n[1], n[2], 0.0);
    normalsArray.push(n[0], n[1], n[2], 0.0);

    index += 3;
}

function makeRing(inner, outer, n) {
    for (var i = 0; i < n; i++) {
        var a1 = radians(i * 360 / n);
        var a2 = radians((i + 1) * 360 / n);

        var i1 = vec4(inner * Math.cos(a1), 0, inner * Math.sin(a1), 1);
        var o1 = vec4(outer * Math.cos(a1), 0, outer * Math.sin(a1), 1);
        var i2 = vec4(inner * Math.cos(a2), 0, inner * Math.sin(a2), 1);
        var o2 = vec4(outer * Math.cos(a2), 0, outer * Math.sin(a2), 1);

        ringPoints.push(i1, o1, o2, i1, o2, i2);
        for (var k2 = 0; k2 < 6; k2++) {
            ringNormals.push(vec4(0, 1, 0, 0));
            ringHeights.push(0);
        }
    }
}

function bindPlanetBuffers(vb, nb, hb) {
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    var vPos = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPos, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPos);

    gl.bindBuffer(gl.ARRAY_BUFFER, nb);
    var vNor = gl.getAttribLocation(program, "vNormal");
    gl.vertexAttribPointer(vNor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vNor);

    gl.bindBuffer(gl.ARRAY_BUFFER, hb);
    var vHei = gl.getAttribLocation(program, "vHeight");
    gl.vertexAttribPointer(vHei, 1, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vHei);
}

function planetPos(p) {
    var pl = planets[p];
    var orbit = realScale ? realOrbits[p] : pl.orbit;
    var x = orbit * Math.cos(radians(pl.angle));
    var z = orbit * Math.sin(radians(pl.angle));
    return vec3(x, 0, z);
}

function planetSize(p) {
    return realScale ? realSizes[p] : planets[p].size;
}

function showToast(message) {
    var toast = document.getElementById("toast");
    toast.textContent = message;
    toast.style.opacity = 1;

    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
        toast.style.opacity = 0;
    }, 1000);
}

function updateWarp() {
    warpT += 0.01;
    if (warpT >= 1) {
        warpT = 1;
        warping = false;
        showToast(names[warpTarget] + " 도착");
    }

    var target = planetPos(warpTarget);
    var size = planetSize(warpTarget);
    var dest = vec3(target[0], target[1] + size, target[2] + size * 6 + 2);

    var t = warpT * warpT * (3 - 2 * warpT);
    camPos = mix(warpFrom, dest, t);
}

function checkSun() {
    if (warping) {
        document.getElementById("heat").style.opacity = 0;
        return;
    }

    var d = length(camPos);
    var heat = (7 - d) / (7 - 3.5);
    if (heat < 0) heat = 0;
    if (heat > 1) heat = 1;

    document.getElementById("heat").style.opacity = heat;
    if (heat > 0) showToast("선체 과열 " + Math.floor(heat * 100) + "%");

    if (d < 3.5) {
        var flash = document.getElementById("flash");
        flash.style.transition = "none";
        flash.style.opacity = 1;
        clearTimeout(flashTimer);
        flashTimer = setTimeout(function () {
            flash.style.transition = "opacity 1.5s";
            flash.style.opacity = 0;
        }, 50);

        camPos = vec3(startPos[0], startPos[1], startPos[2]);
        warping = false;
        showToast("선체 폭발! 출발 지점에서 재시작");
    }
}

function randRange(min, max) {
    return min + Math.random() * (max - min);
}

function makeStars() {
    var aspect = canvas.width / canvas.height;
    halfH = 58;
    halfW = 58 * aspect;

    for (var i = 0; i < numStars; i++) {
        var x = randRange(-halfW, halfW);
        var y = randRange(-halfH, halfH);
        var z = randRange(-100, -1);
        starsArray.push(vec4(x, y, z, 1));
    }
}

// 이미지를 불러와서 픽셀 값을 배열로 꺼내두기
function loadHeightMap(src, callback) {
    var img = new Image();
    img.onload = function () {
        var c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        var ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        heightData = ctx.getImageData(0, 0, img.width, img.height).data;
        heightW = img.width;
        heightH = img.height;
        callback();
    };
    img.src = src;
}

function height(lat, lon) {
    // (위도, 경도) → 이미지 좌표 (0~1)
    var u = ((((180 - lon) % 360) + 360) % 360) / 360;
    var v = (90 - lat) / 180;

    // 0~1 → 픽셀 번호
    var px = Math.min(heightW - 1, Math.floor(u * heightW));
    var py = Math.min(heightH - 1, Math.floor(v * heightH));

    // 그 픽셀의 밝기(0~255)를 0~1로
    return heightData[4 * (py * heightW + px)] / 255;
}

function spherePoint(lat, lon) {
    var phi = radians(lat);
    var lambda = radians(lon);

    var r = 1 + k * height(lat, lon);

    var x = r * Math.cos(phi) * Math.cos(lambda);
    var y = r * Math.sin(phi);
    var z = r * Math.cos(phi) * Math.sin(lambda);

    return vec4(x, y, z, 1.0);
}

function makeGlobe() {
    for (var i = 0; i < 180 / step; i++) {
        for (var j = 0; j < 360 / step; j++) {

            var lat = -90 + i * step;
            var lon = j * step;

            var bl = spherePoint(lat, lon);
            var br = spherePoint(lat, lon + step);
            var tl = spherePoint(lat + step, lon);
            var tr = spherePoint(lat + step, lon + step);

            var hbl = height(lat, lon);
            var hbr = height(lat, lon + step);
            var htl = height(lat + step, lon);
            var htr = height(lat + step, lon + step);

            triangle(tl, tr, bl);
            heightsArray.push(htl, htr, hbl);

            triangle(tr, br, bl);
            heightsArray.push(htr, hbr, hbl);
        }
    }
}


function divideTriangle(a, b, c, count) {
    if (count > 0) {

        var ab = mix(a, b, 0.5);
        var ac = mix(a, c, 0.5);
        var bc = mix(b, c, 0.5);

        ab = normalize(ab, true);
        ac = normalize(ac, true);
        bc = normalize(bc, true);

        divideTriangle(a, ab, ac, count - 1);
        divideTriangle(ab, b, bc, count - 1);
        divideTriangle(bc, c, ac, count - 1);
        divideTriangle(ab, bc, ac, count - 1);
    }
    else {
        triangle(a, b, c);
    }
}


function tetrahedron(a, b, c, d, n) {
    divideTriangle(a, b, c, n);
    divideTriangle(d, c, b, n);
    divideTriangle(a, d, b, n);
    divideTriangle(a, c, d, n);
}

window.onload = function () {
    loadHeightMap("srtm_ramp2.world.5400x2700.jpg", init);
};

function init() {
    canvas = document.getElementById("gl-canvas");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    gl = WebGLUtils.setupWebGL(canvas);
    if (!gl) { alert("WebGL isn't available"); }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);

    gl.enable(gl.DEPTH_TEST);

    //
    //  Load shaders and initialize attribute buffers
    //
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    starProgram = initShaders(gl, "star-vertex-shader", "star-fragment-shader");

    var ambientProduct = mult(lightAmbient, materialAmbient);
    var diffuseProduct = mult(lightDiffuse, materialDiffuse);
    var specularProduct = mult(lightSpecular, materialSpecular);

    makeStars();
    makeGlobe();

    lBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, lBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, 16 * 2 * numStars, gl.DYNAMIC_DRAW);

    sBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(starsArray), gl.STATIC_DRAW);

    nBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(normalsArray), gl.STATIC_DRAW);

    var vNormal = gl.getAttribLocation(program, "vNormal");
    gl.vertexAttribPointer(vNormal, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vNormal);

    hBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, hBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(heightsArray), gl.STATIC_DRAW);

    var vHeight = gl.getAttribLocation(program, "vHeight");
    gl.vertexAttribPointer(vHeight, 1, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vHeight);

    vBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(pointsArray), gl.STATIC_DRAW);

    var vPosition = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");
    normalMatrixLoc = gl.getUniformLocation(program, "normalMatrix");

    planetColorLoc = gl.getUniformLocation(program, "planetColor");
    isEarthLoc = gl.getUniformLocation(program, "isEarth");
    isSunLoc = gl.getUniformLocation(program, "isSun");

    isSmoothLoc = gl.getUniformLocation(program, "isSmooth");
    stripeLoc = gl.getUniformLocation(program, "stripe");

    makeRing(1.4, 2.3, 120);

    rvBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, rvBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(ringPoints), gl.STATIC_DRAW);

    rnBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, rnBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(ringNormals), gl.STATIC_DRAW);

    rhBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, rhBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ringHeights), gl.STATIC_DRAW);

    window.addEventListener("keydown", function (event) {
        keys[event.code] = true;

        if (event.code.startsWith("Digit")) {
            var n = parseInt(event.code.substring(5));
            if (n >= 1 && n <= 8) {
                warpTarget = n;
                showToast("목적지: " + names[n] + " (Enter로 워프)");
            }
        }
        if (event.code === "Enter" && !warping) {
            warping = true;
            warpT = 0;
            warpFrom = vec3(camPos[0], camPos[1], camPos[2]);
            showToast(names[warpTarget] + "(으)로 워프!");
        }

        if (event.code === "KeyR") {
            realScale = !realScale;
            camPos = vec3(startPos[0], startPos[1], startPos[2]);
            if (realScale) showToast("실제 비율: 지구까지 645, 해왕성까지 19461");
            else showToast("보기 좋은 비율");
        }

        if (event.code === "ArrowUp") {
            speed += 0.05;
            if (speed > 0.5) speed = 0.5;
            showToast("속도: " + speed.toFixed(2));
        }
        if (event.code === "ArrowDown") {
            speed -= 0.05;
            if (speed < 0.1) speed = 0.1;
            showToast("속도: " + speed.toFixed(2));
        }
    });

    window.addEventListener("keyup", function (event) {
        keys[event.code] = false;
    });

    gl.uniform4fv(gl.getUniformLocation(program,
        "ambientProduct"), flatten(ambientProduct));
    gl.uniform4fv(gl.getUniformLocation(program,
        "diffuseProduct"), flatten(diffuseProduct));
    gl.uniform4fv(gl.getUniformLocation(program,
        "specularProduct"), flatten(specularProduct));
    gl.uniform4fv(gl.getUniformLocation(program,
        "lightPosition"), flatten(lightPosition));
    gl.uniform1f(gl.getUniformLocation(program,
        "shininess"), materialShininess);

    render();
}


function render() {
    gl.useProgram(program);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (warping) {
        updateWarp();
    } else {
        if (keys["KeyW"]) camPos[2] -= speed;
        if (keys["KeyS"]) camPos[2] += speed;
        if (keys["KeyD"]) camPos[0] += speed;
        if (keys["KeyA"]) camPos[0] -= speed;
        if (keys["Space"]) camPos[1] += speed;
        if (keys["ShiftLeft"]) camPos[1] -= speed;
    }
    checkSun();

    eye = vec3(radius * Math.sin(theta) * Math.cos(phi),
        radius * Math.sin(theta) * Math.sin(phi), radius * Math.cos(theta));   // 별
    var at2 = vec3(camPos[0], camPos[1], camPos[2] - 1);
    var view = lookAt(camPos, at2, up);                                    // 내 시점

    spin += 0.5;
    projectionMatrix = perspective(60, canvas.width / canvas.height, 0.1, realScale ? 25000 : 150);    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    var sunEye = vec4(view[0][3], view[1][3], view[2][3], 1.0);
    gl.uniform4fv(gl.getUniformLocation(program, "lightPosition"), flatten(sunEye));

    for (var p = 0; p < planets.length; p++) {
        var pl = planets[p];
        bindPlanetBuffers(vBuffer, nBuffer, hBuffer);

        if (!realScale) pl.angle += pl.orbitSpeed;

        var pos = planetPos(p);
        var x = pos[0];
        var z = pos[2];
        var sz = planetSize(p);

        var model = mult(translate(x, 0, z), mult(rotateX(pl.tilt),
            mult(scalem(sz, sz, sz), rotateY(spin))));
        modelViewMatrix = mult(view, model);

        normalMatrix = mat3(
            modelViewMatrix[0][0], modelViewMatrix[0][1], modelViewMatrix[0][2],
            modelViewMatrix[1][0], modelViewMatrix[1][1], modelViewMatrix[1][2],
            modelViewMatrix[2][0], modelViewMatrix[2][1], modelViewMatrix[2][2]
        );

        gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));
        gl.uniformMatrix3fv(normalMatrixLoc, false, flatten(normalMatrix));
        gl.uniform4fv(planetColorLoc, flatten(pl.color));
        gl.uniform1f(isEarthLoc, pl.isEarth);

        gl.uniform1f(isSunLoc, pl.isSun);
        gl.uniform1f(isSmoothLoc, pl.smooth);
        gl.uniform1f(stripeLoc, pl.stripe);

        gl.drawArrays(gl.TRIANGLES, 0, index);

        if (pl.ring) {
            bindPlanetBuffers(rvBuffer, rnBuffer, rhBuffer);

            var ringModel = mult(translate(x, 0, z), mult(rotateX(pl.tilt), scalem(sz, sz, sz)));
            gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(mult(view, ringModel)));
            gl.uniform4fv(planetColorLoc, flatten(vec4(0.75, 0.68, 0.50, 1.0)));
            gl.uniform1f(isSunLoc, 1);
            gl.uniform1f(isSmoothLoc, 0);
            gl.uniform1f(stripeLoc, 0);

            gl.drawArrays(gl.TRIANGLES, 0, ringPoints.length);
        }
    }

    for (var i = 0; i < numStars; i++) { //별 이동
        var s = starsArray[i];

        if (warping) s[2] += 3;

        if (keys["KeyW"]) s[2] += speed;
        if (keys["KeyS"]) s[2] -= speed;
        if (keys["KeyD"]) s[0] -= speed;
        if (keys["KeyA"]) s[0] += speed;
        if (keys["Space"]) s[1] -= speed;
        if (keys["ShiftLeft"]) s[1] += speed;

        if (s[0] > halfW) s[0] -= 2 * halfW;
        if (s[0] < -halfW) s[0] += 2 * halfW;
        if (s[1] > halfH) s[1] -= 2 * halfH;
        if (s[1] < -halfH) s[1] += 2 * halfH;

        if (s[2] > 0) s[2] -= 100;
        if (s[2] < -100) s[2] += 100;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, sBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, flatten(starsArray));

    gl.useProgram(starProgram); //별그리기
    if (warping) {
        linesArray = [];
        for (var i = 0; i < numStars; i++) {
            var s = starsArray[i];
            linesArray.push(s);
            linesArray.push(vec4(s[0], s[1], s[2] - 15, 1));
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, lBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, flatten(linesArray));
    } else {
        gl.bindBuffer(gl.ARRAY_BUFFER, sBuffer);
    }

    var sPos = gl.getAttribLocation(starProgram, "vPosition");
    gl.vertexAttribPointer(sPos, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(sPos);

    gl.uniformMatrix4fv(gl.getUniformLocation(starProgram, "modelViewMatrix"), false, flatten(lookAt(eye, at, up)));
    gl.uniformMatrix4fv(gl.getUniformLocation(starProgram, "projectionMatrix"), false, flatten(projectionMatrix));

    if (warping) gl.drawArrays(gl.LINES, 0, 2 * numStars);
    else gl.drawArrays(gl.POINTS, 0, numStars);

    window.requestAnimFrame(render);
}