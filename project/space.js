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
var theta  = 0.0;
var phi    = 0.0;
var dr = 5.0 * Math.PI/180.0;

var left = -3.0;
var right = 3.0;
var ytop =3.0;
var bottom = -3.0;

var va = vec4(0.0, 0.0, -1.0,1);
var vb = vec4(0.0, 0.942809, 0.333333, 1);
var vc = vec4(-0.816497, -0.471405, 0.333333, 1);
var vd = vec4(0.816497, -0.471405, 0.333333,1);

var lightPosition = vec4(1.0, 1.0, 1.0, 0.0 );
var lightAmbient = vec4(0.2, 0.2, 0.2, 1.0 );
var lightDiffuse = vec4( 1.0, 1.0, 1.0, 1.0 );
var lightSpecular = vec4( 1.0, 1.0, 1.0, 1.0 );

var materialAmbient = vec4( 1.0, 1.0, 1.0, 1.0 );
var materialDiffuse = vec4( 1.0, 1.0, 1.0, 1.0 );
var materialSpecular = vec4( 1.0, 1.0, 1.0, 1.0 );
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

var planets = [
    // 태양
    { size: 3.0, orbit: 0,  angle: 0,   orbitSpeed: 0,    color: vec4(1.0, 0.8, 0.3, 1.0),   isEarth: 0, isSun: 1 },
    // 지구
    { size: 0.5, orbit: 12, angle: 0,   orbitSpeed: 0.5,  color: vec4(1.0, 1.0, 1.0, 1.0),   isEarth: 1, isSun: 0 },
    // 목성
    { size: 1.5, orbit: 25, angle: 90,  orbitSpeed: 0.35, color: vec4(0.85, 0.65, 0.45, 1.0), isEarth: 0, isSun: 0 },
    // 토성
    { size: 1.2, orbit: 38, angle: 180, orbitSpeed: 0.2,  color: vec4(0.90, 0.80, 0.55, 1.0), isEarth: 0, isSun: 0 },
    // 천왕성
    { size: 0.8, orbit: 50, angle: 270, orbitSpeed: 0.05, color: vec4(0.55, 0.85, 0.90, 1.0), isEarth: 0, isSun: 0 }
];
var planetColorLoc, isEarthLoc, isSunLoc;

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

function showToast(message) {
    var toast = document.getElementById("toast");
    toast.textContent = message;
    toast.style.opacity = 1;

    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
        toast.style.opacity = 0;
    }, 1000);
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
    var phi    = radians(lat);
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
            heightsArray.push(htr, hbr, hbl);        }
    }
}


function divideTriangle(a, b, c, count) {
    if ( count > 0 ) {

        var ab = mix( a, b, 0.5);
        var ac = mix( a, c, 0.5);
        var bc = mix( b, c, 0.5);

        ab = normalize(ab, true);
        ac = normalize(ac, true);
        bc = normalize(bc, true);

        divideTriangle( a, ab, ac, count - 1 );
        divideTriangle( ab, b, bc, count - 1 );
        divideTriangle( bc, c, ac, count - 1 );
        divideTriangle( ab, bc, ac, count - 1 );
    }
    else {
        triangle( a, b, c );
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
    canvas = document.getElementById( "gl-canvas" );
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    gl = WebGLUtils.setupWebGL( canvas );
    if ( !gl ) { alert( "WebGL isn't available" ); }

    gl.viewport( 0, 0, canvas.width, canvas.height );
    gl.clearColor( 0.0, 0.0, 0.0, 1.0 );

    gl.enable(gl.DEPTH_TEST);

    //
    //  Load shaders and initialize attribute buffers
    //
    program = initShaders( gl, "vertex-shader", "fragment-shader" );
    gl.useProgram( program );

    starProgram = initShaders(gl, "star-vertex-shader", "star-fragment-shader");

    var ambientProduct = mult(lightAmbient, materialAmbient);
    var diffuseProduct = mult(lightDiffuse, materialDiffuse);
    var specularProduct = mult(lightSpecular, materialSpecular);

    makeStars();
    makeGlobe();

    sBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(starsArray), gl.STATIC_DRAW);

    nBuffer = gl.createBuffer();
    gl.bindBuffer( gl.ARRAY_BUFFER, nBuffer);
    gl.bufferData( gl.ARRAY_BUFFER, flatten(normalsArray), gl.STATIC_DRAW );

    var vNormal = gl.getAttribLocation( program, "vNormal" );
    gl.vertexAttribPointer( vNormal, 4, gl.FLOAT, false, 0, 0 );
    gl.enableVertexAttribArray( vNormal);

    hBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, hBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(heightsArray), gl.STATIC_DRAW);

    var vHeight = gl.getAttribLocation(program, "vHeight");
    gl.vertexAttribPointer(vHeight, 1, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vHeight);

    vBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(pointsArray), gl.STATIC_DRAW);

    var vPosition = gl.getAttribLocation( program, "vPosition");
    gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    modelViewMatrixLoc = gl.getUniformLocation( program, "modelViewMatrix" );
    projectionMatrixLoc = gl.getUniformLocation( program, "projectionMatrix" );
    normalMatrixLoc = gl.getUniformLocation( program, "normalMatrix" );

    planetColorLoc = gl.getUniformLocation(program, "planetColor");
    isEarthLoc     = gl.getUniformLocation(program, "isEarth");
    isSunLoc       = gl.getUniformLocation(program, "isSun");

    window.addEventListener("keydown", function (event) {
        keys[event.code] = true;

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

    gl.uniform4fv( gl.getUniformLocation(program,
       "ambientProduct"),flatten(ambientProduct) );
    gl.uniform4fv( gl.getUniformLocation(program,
       "diffuseProduct"),flatten(diffuseProduct) );
    gl.uniform4fv( gl.getUniformLocation(program,
       "specularProduct"),flatten(specularProduct) );
    gl.uniform4fv( gl.getUniformLocation(program,
       "lightPosition"),flatten(lightPosition) );
    gl.uniform1f( gl.getUniformLocation(program,
       "shininess"),materialShininess );

    render();
}


function render() {
    gl.useProgram(program);
    gl.clear( gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (keys["KeyW"])      camPos[2] -= speed;
    if (keys["KeyS"])      camPos[2] += speed;
    if (keys["KeyD"])      camPos[0] += speed;
    if (keys["KeyA"])      camPos[0] -= speed;
    if (keys["Space"])     camPos[1] += speed;
    if (keys["ShiftLeft"]) camPos[1] -= speed;

    eye = vec3(radius*Math.sin(theta)*Math.cos(phi),
        radius*Math.sin(theta)*Math.sin(phi), radius*Math.cos(theta));   // 별
    var at2 = vec3(camPos[0], camPos[1], camPos[2] - 1);
    var view = lookAt(camPos, at2, up);                                    // 내 시점

    spin += 0.5;
    projectionMatrix = perspective(60, canvas.width / canvas.height, 0.1, 150);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    var sunEye = vec4(view[0][3], view[1][3], view[2][3], 1.0);
    gl.uniform4fv(gl.getUniformLocation(program, "lightPosition"), flatten(sunEye));

    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
    var vPos = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPos, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPos);

    gl.bindBuffer(gl.ARRAY_BUFFER, nBuffer);
    var vNor = gl.getAttribLocation(program, "vNormal");
    gl.vertexAttribPointer(vNor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vNor);

    gl.bindBuffer(gl.ARRAY_BUFFER, hBuffer);
    var vHei = gl.getAttribLocation(program, "vHeight");
    gl.vertexAttribPointer(vHei, 1, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vHei);

    for (var p = 0; p < planets.length; p++) {
        var pl = planets[p];
        pl.angle += pl.orbitSpeed;

        var x = pl.orbit * Math.cos(radians(pl.angle));
        var z = pl.orbit * Math.sin(radians(pl.angle));

        var model = mult(translate(x, 0, z),
                    mult(scalem(pl.size, pl.size, pl.size), rotateY(spin)));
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

        gl.drawArrays(gl.TRIANGLES, 0, index);
    }

    for (var i = 0; i < numStars; i++) { //별 이동
        var s = starsArray[i];

        if (keys["KeyW"])      s[2] += speed;
        if (keys["KeyS"])      s[2] -= speed;
        if (keys["KeyD"])      s[0] -= speed;
        if (keys["KeyA"])      s[0] += speed;
        if (keys["Space"])     s[1] -= speed;
        if (keys["ShiftLeft"]) s[1] += speed;

        if (s[0] >  halfW) s[0] -= 2 * halfW;
        if (s[0] < -halfW) s[0] += 2 * halfW;
        if (s[1] >  halfH) s[1] -= 2 * halfH;
        if (s[1] < -halfH) s[1] += 2 * halfH;

        if (s[2] > 0)    s[2] -= 100;
        if (s[2] < -100) s[2] += 100;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, sBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, flatten(starsArray));

    gl.useProgram(starProgram); //별그리기

    gl.bindBuffer(gl.ARRAY_BUFFER, sBuffer);
    var sPos = gl.getAttribLocation(starProgram, "vPosition");
    gl.vertexAttribPointer(sPos, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(sPos);

    gl.uniformMatrix4fv(gl.getUniformLocation(starProgram, "modelViewMatrix"), false, flatten(lookAt(eye, at, up)));
    gl.uniformMatrix4fv(gl.getUniformLocation(starProgram, "projectionMatrix"), false, flatten(projectionMatrix));

    gl.drawArrays(gl.POINTS, 0, numStars);

    window.requestAnimFrame(render);
}