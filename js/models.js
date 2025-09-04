class ThreeScene {
    static RADIUS_SPHERE = 1000;

    constructor(scene, renderer, camera, stereocamera, pluginAPI) {

        if (!pluginAPI || !pluginAPI.assignObjectProperties) {
            throw new Error("Invalid plugin API provided");
        }

        this.meshes = [];
        this.labels = []
        this.texts = []

        this.pluginAPI = pluginAPI; //все параметры krpano в этой переменной (берется из плагина three.krpanoplugin)
        this.radiusSphere = window.sceneConfig.radius


        this.initScene(scene, renderer, camera, stereocamera);
        // this.initFog()
        this.initLighting(); //освещение

        this.initGrid() //сетка
        // this.initEclipse(23.5);
        this.initTime() //время рассвета и заката
        this.initEvents() //обработчик изменения времени

        this.initMaterials(); //материалы солнца, эклиптики, подписей

        this.createSunPath() //эклиптика
        this.createSun(this.times.sunrise) //солнце
        this.createMultipleSun() //промежуточные положения солнца (ежечасно)
        // this.createSunsetAndSunrise()

        this.initPostProccesing(); //эффекты пост обработки

        this.initHelpers() //отрисовка осей координат ( showAxes: true)




        this.animate = this.animate.bind(this); //привязка контекста this к функции animate
        this.animate();
    }

    animate() {
        requestAnimationFrame(this.animate);
        TWEEN.update(); // Обновляем анимацию каждый кадр (метод библиотеки TWEEN.js, который обновляет все активные анимации)
    }

    initScene(scene, renderer, camera, stereocamera) {
        this.scene = scene;
        this.renderer = renderer;
        this.camera = camera;
        this.stereocamera = stereocamera;

    }

    initFog() {
        const fog = new THREE.Fog({
            color: 0x424242,
            near: 1,
            far: 2000
        })

        this.scene.fog = fog
    }

    initHelpers() {
        const tumbler = window.debug.showAxes

        if (tumbler) {
            const axesHelper = new THREE.AxesHelper(15); // Размер осей (5 единиц)
            this.scene.add(axesHelper);
        }

        this.isGridVisible = false; // Флаг состояния
        this.currentTween = null; // Для управления анимацией

        this.toogleScene()
        // this.toogleGrid()
    }

    initCamera() {
        this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 10000);
        // this.camera.position.z = 0;
        this.camera.position.set(0, 0, 10)
    }

    initRenderer() {
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setClearColor(0x808080, 1);
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        document.querySelector('#three-container').appendChild(this.renderer.domElement);
    }

    initLighting() {
        this.light = new THREE.DirectionalLight(0xffffff, 1);
        this.light.position.set(1, 1, 1).normalize();
        this.scene.add(this.light);

        this.pointLightOne = new THREE.PointLight(0xFFA500, 0.3);
        this.pointLightOne.position.set(1, 1, 1).normalize()
        this.scene.add(this.pointLightOne)

        this.pointLightTwo = new THREE.PointLight(0x87CEEB, 0.3);
        this.pointLightTwo.position.set(1, 1, 1).normalize()
        this.scene.add(this.pointLightTwo)
    }

    updatePointLighting(sunsetPos, sunrisePos) {
        this.pointLightOne.position.copy(sunrisePos)
        this.pointLightTwo.position.copy(sunsetPos)
    }

    updateLighting(position) {
        this.light.position.copy(position)
    }

    initMaterials() {
        //материалы солнца
        this.sunriseMaterial = new THREE.MeshBasicMaterial({
            color: 0xffff4f,         // Тёплый жёлто-оранжевый
            transparent: true,       // Для плавных краёв
            opacity: 0.4,            // Лёгкая полупрозрачность

            depthTest: true,
            depthWrite: true,
        })

        this.textMaterial = new THREE.MeshBasicMaterial({
            color: 'white',
            transparent: true,
            opacity: 0.5
        })

        this.sunsetMaterial = new THREE.MeshBasicMaterial({
            color: 0xffff7f,
            transparent: true,       // Для плавных краёв
            opacity: 0.4,            // Лёгкая полупрозрачность

            depthTest: true,
            depthWrite: true,
        })

        this.sunMaterial = new THREE.MeshBasicMaterial({
            color: 0xFFB56B,

            emissive: 0xffff00, // Золотистое свечение
            emissiveIntensity: 1.0,
        })

        this.multipleSunMaterial = new THREE.MeshBasicMaterial({
            color: 0xffff7f,         // Тёплый жёлто-оранжевый
            transparent: true,
            opacity: 0.7,
            emissive: 0xffaa33,      // Слабое свечение (имитация рассеянного света)
            emissiveIntensity: 0.3,
            // premultipliedAlpha: false,
            // blending: THREE.CustomBlending,
            // blendSrc: THREE.SrcAlphaFactor,
            // blendDst: THREE.SrcColorFactor
        });

        this.sunsetAndSunriseMaterial = new THREE.MeshBasicMaterial({
            color: 0xffff00,
            transparent: true,
            opacity: 0.7
        })

        this.tubeShaderMaterial = new THREE.ShaderMaterial({
            uniforms: {
                baseOpacity: { value: 0.5 } // Базовая прозрачность (настройте: 0.5–1.0)
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv; // UV-координаты вдоль трубы
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float baseOpacity;
                varying vec2 vUv;
    
                void main() {
                    // Градиент: синий -> жёлтый -> красный -> жёлтый -> синий
                    vec3 color;
                    float t = vUv.x; // Координата вдоль трубы (0.0 - начало, 1.0 - конец)
                    
                    if (t < 0.25) {
                        // Синий -> Жёлтый (0.0 -> 0.25)
                        color = mix(vec3(0.0, 0.0, 1.0), vec3(1.0, 1.0, 0.0), t * 4.0);
                    } else if (t < 0.5) {
                        // Жёлтый -> Красный (0.25 -> 0.5)
                        color = mix(vec3(1.0, 1.0, 0.0), vec3(1.0, 0.0, 0.0), (t - 0.25) * 4.0);
                    } else if (t < 0.75) {
                        // Красный -> Жёлтый (0.5 -> 0.75)
                        color = mix(vec3(1.0, 0.0, 0.0), vec3(1.0, 1.0, 0.0), (t - 0.5) * 4.0);
                    } else {
                        // Жёлтый -> Синий (0.75 -> 1.0)
                        color = mix(vec3(1.0, 1.0, 0.0), vec3(0.0, 0.0, 1.0), (t - 0.75) * 4.0);
                    }
    
                    // Прозрачность: исчезает к концам
                    float alpha = baseOpacity * sin(t * 3.14159); // Плавное затухание (0 -> 1 -> 0)
    
                    gl_FragColor = vec4(color, alpha);
                }
            `,
            transparent: true,
            depthTest: true,                 // Тест глубины не нужен для полноэкранного оверлея
            depthWrite: false,
        });

        this.compositeMaterial = new THREE.ShaderMaterial({
            uniforms: {
                // Сюда будет передаваться текстура с результатом работы bloomComposer
                bloomTexture: { value: null },
                baseTexture: { value: null },
            },
            vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            // Для полноэкранного квадрата используем позицию напрямую,
            // без матриц камеры/вида/модели
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
            fragmentShader: `
        uniform sampler2D bloomTexture;
        uniform sampler2D baseTexture;

        varying vec2 vUv;
        void main() {
            // Получаем цвет свечения из текстуры bloomComposer'а
            vec4 bloomColor = texture2D(bloomTexture, vUv);
            vec4 baseColor = texture2D(baseTexture, vUv);

            // Просто выводим цвет свечения.
            // Фактическое смешивание произойдет за счет настроек
            // WebGL blending mode (AdditiveBlending), установленных ниже.
            gl_FragColor = bloomColor;
        }
    `,
            blending: THREE.AdditiveBlending, // Используем аддитивное смешивание для эффекта свечения
            // depthTest: false,                 // Тест глубины не нужен для полноэкранного оверлея
            // depthWrite: false,                // Запись в буфер глубины не нужна
            transparent: true                 // Включаем прозрачность для корректного смешивания
        });
    }

    initGrid() {
        const geometry = new THREE.SphereGeometry(this.radiusSphere, 72, 18, 0, 2 * Math.PI, 0, -Math.PI / 2);

        const edges = new THREE.EdgesGeometry(geometry);

        const material = new THREE.LineBasicMaterial({
            color: 0xd3d3d3,
            linewidth: 1,
            transparent: true,
            opacity: 0,
            premultipliedAlpha: true,
            depthFunc: THREE.LessDepth
        });  // Оранжевый цвет сетки

        this.grid = new THREE.LineSegments(edges, material);
        this.grid.scale.set(1, -1, 1);
        this.grid.name = 'grid'
        this.scene.add(this.grid)
    }

    initEclipse(angle) {
        const points = [];
        const radius = this.radiusSphere;
        const inclination = THREE.Math.degToRad(angle);

        for (let i = 0; i <= 180; i++) {
            const phi = THREE.Math.degToRad(i);
            const x = radius * Math.cos(phi);
            const y = radius * Math.sin(phi) * Math.cos(inclination);
            const z = radius * Math.sin(phi) * Math.sin(inclination);

            points.push(new THREE.Vector3(x, y, z));
        }

        const curveGeometry = new THREE.Geometry();
        curveGeometry.vertices = points;

        const material = new THREE.LineBasicMaterial({ color: 0xffa500, linewidth: 800 });

        this.eclipse = new THREE.Line(curveGeometry, material);

        this.scene.add(this.eclipse);
    }

    initTime() {
        this.date = window.initUTCTime;
        this.late = window.late
        this.lon = window.lon

        //this.times = SunCalc.getTimes(this.date, this.late, this.lon); 
        this.times = SunCalc.getTimes(this.date, this.late, this.lon)

    }

    initEvents() {
        window.addEventListener('timeChanged', (event) => {

            const property = event.detail.property;

            if (property === 'minutes') {
                this.changeTime();
                this.changeSun()
            }

        });

        window.addEventListener('dateChanged', (event) => {
            const property = event.detail.property

            this.changeDate()
        })

        /*     document.getElementById('open-modal').addEventListener('click', () => {
                this.toogleGrid()
                this.toogleScene()
            }); */

        //наш обработчик на нажатие кнопки с калькулятором в нижнем меню
        /* document.getElementById('id_h_menu_btnsuncalc').addEventListener('click', () => {
            //появление сетки
            console.log('id_h_menu_btnsuncalc');
            this.toogleGrid();
            this.toogleScene();
            //анимация появления солнца
            if (!isStarted) {
                animate(); 
                isStarted = 1;
            }
        }); */
        //кнопка "Закрыть" подменю с калькулятором
        document.getElementById('h_submenu_btnclose').addEventListener('click', () => {
            //скрытие сетки
            this.toogleGrid();
            this.toogleScene();

        });
    }

    changeTime() {
        this.date = window.currentDateData.currentDate()
        //this.times = SunCalc.getTimes(this.date, this.late, this.lon)
        this.times = SunCalc.getTimes(this.date, this.late, this.lon)
    }

    changeDate() {
        this.changeTime()

        this.destroyScene()

        this.createSun()
        this.createMultipleSun()
        this.createSunsetAndSunrise()
        this.createSunPath()
    }

    toogleScene() {
        //traverse (функция threejs) - перебирает все дочерние объекты объекта scaene 
        this.scene.traverse((object) => {
            if (object.name === "grid") return;

            if (object.material) {
                object.visible = !object.visible;
            }

        })

        // this.grid.visible = !this.grid.visible;
    }

    toogleGrid() {
        if (this.currentTween) {
            this.currentTween.stop();
        }

        // Определяем целевое значение
        const targetOpacity = this.isGridVisible ? 0 : 0.15;

        // Создаем новый твин
        this.currentTween = new TWEEN.Tween(this.grid.material)
            .to({ opacity: targetOpacity }, 400)
            .easing(TWEEN.Easing.Quadratic.InOut)
            .onUpdate(() => {
                //console.log(this.grid.material.opacity);
            })
            .onComplete(() => {
                this.isGridVisible = !this.isGridVisible; // Меняем состояние
            })
            .start();
    }

    destroyScene() {
        this.scene.remove(this.sun)
        this.sun.geometry.dispose()
        this.sun = null

        this.meshes.forEach(mesh => {
            this.scene.remove(mesh)
            mesh.geometry.dispose()
            mesh = null
        })

        this.meshes = []

        this.labels.forEach(group => {
            this.scene.remove(group)

            group.traverse(mesh => {
                if (mesh.isMesh) {
                    mesh.geometry.dispose()
                    mesh = null
                }

            })

            group = null;
        })

        this.labels = []

        this.texts.forEach(group => {
            this.scene.remove(group)

            group.traverse(mesh => {
                if (mesh.isMesh) {
                    mesh.geometry.dispose()
                    mesh.material.dispose()
                    mesh = null
                }

            })

            group = null;
        })

        this.texts = []

        this.scene.remove(this.sunPath)
        this.sunPath.geometry.dispose()
        this.sunPath = null
    }

    createSun(currentTime = this.date) {
        // const currentTime = this.date;
        // const sunrise = this.times.sunrise;

        const sun = new THREE.Mesh(
            new THREE.SphereGeometry(60, 30, 30),
            this.sunMaterial
        )

        const position = this.getCoordinates(currentTime)

        sun.position.copy(position)
        this.updateLighting(position)

        sun.layers.enable(1);         // Назначаем объект sun на слой 1
        this.scene.add(sun)

        this.sun = sun;
    }

    changeSun() {
        // const date = new Date(this.date)
        // const currentTime = date.setHours(time.hours, time.minutes, 0, 0)

        const position = this.getCoordinates(this.date)

        // setTimeout(() => {
        this.sun.position.copy(position)
        this.updateLighting(position)
        // }, 200)

        // gsap.to(this.sun.position, {
        //     x: position.x,
        //     y: position.y,
        //     z: position.z,
        //     delay: 0.3,
        //     duration: 0.3,
        //     ease: "power1.inOut", // Плавное ускорение/замедление
        //     onUpdate: () => {
        //         this.updateLighting(position)
        //     }
        // });

    }



    createMultipleSun() {

        const times = this.times;

        const sunrise = times.sunrise;
        const sunset = times.sunset;

        let interval = sunset.getUTCHours() - sunrise.getUTCHours();
        interval = interval < 0 ? interval + 24 : interval;

        const hours = Array.from({ length: interval }, (_, i) => sunrise.getUTCHours() + i + 1)

        console.log(hours)

        const sunPoints = hours.map(hour => {
            const time = new Date(sunrise)
            time.setUTCHours(hour, 0, 0, 0);
            return {
                "time": time,
                "position": this.getCoordinates(time)
            }
        })

        const addCircle = (position, time, index, size, tValue, timeLabel) => {

            const sphere = new THREE.Mesh(
                new THREE.SphereGeometry(10.0, 30, 30), //круги для промежуточных положений солнца
                this.multipleSunMaterial
            )

            const a = ((- position.y / this.radiusSphere * 4.0) + 1.0) * (1500.0 / this.radiusSphere);


            sphere.position.copy(position)
            sphere.scale.set(a, a, a);

            this.meshes.push(sphere)
            this.scene.add(sphere)


            const radius = sphere.geometry.parameters.radius * a;

            const tumbler = window.sceneConfig.showLabelsForMultupleSuns
            if (tumbler) {
                this.addSimpleLabel(position, timeLabel, radius);
            }
        }

        sunPoints.forEach((point, index) => {
            var t = index / (sunPoints.length - 1); // Позиция вдоль трубы (0.0 - 1.0)

            let time = this.convertToLocalTime(point.time)

            console.log(point.time)

            var hours = time.getUTCHours();
            var minutes = time.getMinutes();

            if (hours == 13) console.log(point.time.getUTCHours(), point.time.getUTCMinutes())

            addCircle(point.position, point.time, index, 20, t, `${hours.toString().padStart(2, "0")}`);
        });
    }

    convertToLocalTime(date) {
        const localTime = new Date(date.getTime() + window.timezoneOffset * 60 * 60 * 1000);
        return localTime;
    }

    createSunsetAndSunrise() {
        var times = this.times


        var sunrise = times.sunrise;
        var sunset = times.sunset;

        const mainPoints = [sunrise, sunset].map(time => {
            return {
                "time": time,
                "position": this.getCoordinates(time)
            }
        })

        const addCircle = (position, index) => {

            let material = null;

            let isSunset = index ? 1 : 0;
            let isSunrise = !index ? 1 : 0;

            if (isSunrise) {
                material = this.sunriseMaterial
            }

            if (isSunset) {
                material = this.sunsetMaterial
            }

            const halfSphere = new THREE.Mesh(
                // new THREE.SphereGeometry(50, 30, 30, 0, Math.PI * 2, 0, Math.PI / 2),
                new THREE.SphereGeometry(30, 30, 30),
                // tubeMaterial,
                material
                // this.sunsetAndSunriseMaterial
            )

            halfSphere.position.copy(position)
            // halfSphere.layers.enable(1);         // Назначаем объект sun на слой 1

            this.meshes.push(halfSphere)
            this.scene.add(halfSphere)
        }

        mainPoints.forEach((point, index) => {

            const localTime = this.convertToLocalTime(point.time)

            const hours = localTime.getUTCHours().toString().padStart(2, "0");   // "14"
            const minutes = localTime.getUTCMinutes().toString().padStart(2, "0"); // "43"

            // Собираем в нужный формат
            const labelTime = `${hours}:${minutes}`; // "14:43"


            addCircle(point.position, index);

            const tumbler = window.sceneConfig.showLabelsForSunriseAndSunset
            if (tumbler) {
                this.addTextLabel(point.position, labelTime, index)
            }

        })

        const positions = mainPoints.map(point => point.position)
        this.updatePointLighting(...positions)
    }

    createSunPath() {
        //эклиптика
        var date = this.date
        var lon = this.lon

        var times = this.times


        var sunrise = times.sunrise;
        var sunset = times.sunset;

        var timeStep = 15 * 60 * 1000; // 15 минут в миллисекундах
        var currentStep = new Date(sunrise);

        var points = [];

        while (currentStep < sunset) {
            points.push(this.getCoordinates(currentStep));
            currentStep = new Date(currentStep.valueOf() + timeStep);
        }

        var curve = new THREE.CatmullRomCurve3(points);
        var tubeGeometry = new THREE.TubeGeometry(curve, points.length * 2, 5, 30, false);

        var sunPath = new THREE.Mesh(tubeGeometry, this.tubeShaderMaterial);
        this.sunPath = sunPath;
        this.scene.add(sunPath);

    }

    initPostProccesing() {
        // --- Инициализация (Сохраняем релевантные части) ---
        const renderTargetWidth = this.pluginAPI.krpano.webGL.canvas.width;
        const renderTargetHeight = this.pluginAPI.krpano.webGL.canvas.height;

        this.renderTarget = new THREE.WebGLRenderTarget(
            renderTargetWidth,
            renderTargetHeight,
            {
                minFilter: THREE.LinearFilter,
                magFilter: THREE.LinearFilter,
                format: THREE.RGBAFormat
            }
        );


        // --- Настройка Bloom (Используем bloomComposer) ---
        // Этот композитор будет отвечать только за генерацию текстуры свечения
        this.bloomComposer = new THREE.EffectComposer(this.renderer);
        // Важно: результат работы bloomComposer не должен выводиться на экран,
        // а должен сохраняться во внутреннем буфере для последующего использования.
        this.bloomComposer.renderToScreen = false;

        this.bloomStereoComposer = new THREE.EffectComposer(this.renderer, this.renderTarget)
        this.bloomStereoComposer.renderToScreen = false;

        const stereoRenderPass = new THREE.RenderPass(this.scene, this.stereocamera);
        stereoRenderPass.clear = false;         // Очищаем буфер bloomComposer перед отрисовкой входа
        // stereoRenderPass.clearAlpha = 0;       // Очищаем до полностью прозрачного фона
        // stereoRenderPass.clearDepth = true;    // Очищаем буфер глубины

        this.bloomStereoComposer.addPass(stereoRenderPass)
        // 1. Render Pass для входа Bloom
        // Этот проход рендерит вашу основную сцену (или только светящиеся объекты,
        // если вы реализуете выборочное свечение) во внутренний буфер bloomComposer.
        const RenderPass = new THREE.RenderPass(this.scene, this.camera);
        // RenderPass.clear = true;         // Очищаем буфер bloomComposer перед отрисовкой входа
        // RenderPass.clearAlpha = 0;       // Очищаем до полностью прозрачного фона
        // RenderPass.clearDepth = true;    // Очищаем буфер глубины
        this.bloomComposer.addPass(RenderPass);  //добавление эффекта в цепочку эффектов

        // 2. Проход Unreal Bloom
        // Применяет эффект свечения к изображению, полученному от bloomRenderPass.
        const uBloomPass = new THREE.UnrealBloomPass(
            new THREE.Vector2(renderTargetWidth, renderTargetHeight), // Разрешение
            1.5, // Сила свечения (strength)
            0.2, // Радиус свечения (radius)
            0.75 // Порог яркости (threshold)
        );
        this.bloomComposer.addPass(uBloomPass);
        this.bloomStereoComposer.addPass(uBloomPass)

        this.compositeScene = new THREE.Scene();
        this.dummyCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

        const compositePlane = new THREE.PlaneGeometry(2, 2);

        const compositeQuad = new THREE.Mesh(compositePlane, this.compositeMaterial);

        this.compositeScene.add(compositeQuad);

    }

    getCoordinates(currentTime) {
        var position = SunCalc.getPosition(currentTime, this.late, this.lon);

        var azimuth = position.azimuth; // В радианах, от севера по часовой стрелке
        var altitude = - Math.PI + position.altitude; // В радианах, от горизонта вверх

        azimuth += THREE.MathUtils.degToRad(window.sceneConfig.rotation) //поворот эклиптики вдоль оси Z для выставления ее в нужное место на панораме

        // Преобразование в координаты Three.js
        var r = this.radiusSphere; // Радиус сферы
        const M_RAD = 1;

        // // Преобразование в сферические координаты для Three.js
        var theta = Math.PI / 2 - altitude; // Полярный угол от оси Y (вертикаль)
        var phi = - Math.PI / 2 + azimuth; // Азимутальный угол (в плоскости XZ)

        var x = r * Math.cos(altitude * M_RAD) * Math.cos((180 - azimuth) * M_RAD);
        var y = r * Math.sin(altitude * M_RAD);
        var z = r * Math.cos(altitude * M_RAD) * Math.sin((180 - azimuth) * M_RAD);

        return new THREE.Vector3(x, y, z)
    }

    addTextLabel(position, value, index) {
        const loader = new THREE.FontLoader();

        loader.load('fonts/helvetiker_regular.typeface.json', (font) => {
            const geometry = new THREE.TextGeometry(`${value}`, {
                font: font,
                size: 30.5,
                height: 15,
            });
            let material = null;

            let isSunset = index ? 1 : 0;
            let isSunrise = !index ? 1 : 0;

            if (isSunrise) {
                material = this.sunriseMaterial
            }

            if (isSunset) {
                material = this.sunsetMaterial
            }

            geometry.computeBoundingBox();

            const mesh = new THREE.Mesh(geometry, this.textMaterial);

            const group = new THREE.Group();
            group.add(mesh)
            // group.rotation.y = -Math.PI; // Поворот на 180 градусов

            group.position.copy(position)
            group.lookAt(0, 0, 0)
            // mesh.rotateZ = Math.PI

            mesh.rotation.z = -Math.PI; // Поворот на 180 градусов
            // mesh.rotation.y = -Math.PI / 6;
            const textWidth = geometry.boundingBox.max.x - geometry.boundingBox.min.x;


            if (isSunrise) {
                // mesh.rotation.y = Math.PI / 6;
                mesh.position.x += textWidth * 1.45;

            }

            if (isSunset) {
                mesh.position.x -= textWidth * 0.25;
            }


            this.scene.add(group);
            this.labels.push(group);
        });
    }

    addSimpleLabel(position, value, sphereRadius) {
        // 1. Оптимизируем размер холста
        const text = value.toString();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        // 2. Рассчитываем размер холста по содержимому
        ctx.font = '48px sans-serif';
        const textWidth = ctx.measureText(text).width;
        const canvasSize = {
            width: Math.max(100, textWidth + 20), // Минимальная ширина 100px
            height: 60
        };

        canvas.width = canvasSize.width;
        canvas.height = canvasSize.height;

        // 3. Отрисовываем текст без зеркального отражения
        ctx.font = '48px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillText(text, canvas.width / 2 + 2, canvas.height / 2 + 2); // Смещение тени

        ctx.fillStyle = 'white';
        ctx.fillText(text, canvas.width / 2 - 2, canvas.height / 2 - 2); // Центрируем текст

        // 4. Создаем текстуру с правильными настройками
        const texture = new THREE.CanvasTexture(canvas);
        texture.flipY = false; // Только это нужно для коррекции отражения

        // 5. Настраиваем геометрию по размеру текста
        const geometry = new THREE.PlaneGeometry(
            canvasSize.width / 1.1,  // Масштабируем до разумных размеров
            canvasSize.height / 1.1   // (1px холста = 0.02 единицы Three.js)
        );

        const material = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            side: THREE.DoubleSide,
            opacity: 0.4,
            depthTest: false, // Для гарантированного отображения поверх других объектов
            depthWrite: false
        });

        const mesh = new THREE.Mesh(geometry, material);

        const group = new THREE.Group()
        group.add(mesh)
        // 6. Позиционирование относительно сферы
        group.position.copy(position);

        // 7. Направляем надпись к камере (если камера в (0,0,0))
        group.lookAt(this.camera.position); // Используем позицию камеры
        mesh.rotation.y = Math.PI
        // mesh.quaternion.copy(this.camera.quaternion); // Синхронизация с камерой

        // 8. Добавляем небольшое смещение от сферы
        const labelOffset = -2.2 * sphereRadius;
        // mesh.translateX(labelOffset * 1.5 * (this.radiusSphere / (this.radiusSphere - position.y)) + labelOffset * 0.2); // Сдвигаем вдоль нормали
        mesh.translateY(labelOffset * 1.55 * (position.y / this.radiusSphere + 1.25)); // Сдвигаем вдоль нормали

        this.scene.add(group);
        this.texts.push(group);
    }




    togglecalc() {
        //появление сетки	
        this.toogleGrid();
        this.toogleScene();
        //анимация появления солнца
        if (!isStarted) {
            animate();
            isStarted = 1;
        }

    }
    showcalc() {
        //появление калькулятора	
        this.openGrid();
        this.openScene();
        //анимация появления солнца
        if (!isStarted) {
            animate();
            isStarted = 1;
        }
    }

    hidecalc() {
        //скрытие калькулятора	
        this.closeGrid();
        this.closeScene();

    }

    openGrid() {
        //показать сетку
        if (this.currentTween) {
            this.currentTween.stop();
        }

        // Определяем целевое значение
        const targetOpacity = 0.15;

        // Создаем новый твин
        this.currentTween = new TWEEN.Tween(this.grid.material)
            .to({ opacity: targetOpacity }, 400)
            .easing(TWEEN.Easing.Quadratic.InOut)
            .onUpdate(() => {
                //console.log(this.grid.material.opacity);
            })
            .onComplete(() => {
                this.isGridVisible = true; // Меняем состояние
            })
            .start();
    }
    openScene() {
        //traverse (функция threejs) - перебирает все дочерние объекты объекта scaene 
        this.scene.traverse((object) => {
            if (object.name === "grid") return;

            if (object.material) {
                object.visible = true;
            }

        })

    }

    closeGrid() {
        //скрыть сетку
        if (this.currentTween) {
            this.currentTween.stop();
        }

        // Определяем целевое значение
        const targetOpacity = 0;

        // Создаем новый твин
        this.currentTween = new TWEEN.Tween(this.grid.material)
            .to({ opacity: targetOpacity }, 400)
            .easing(TWEEN.Easing.Quadratic.InOut)
            .onUpdate(() => {
                //console.log(this.grid.material.opacity);
            })
            .onComplete(() => {
                this.isGridVisible = false; // Меняем состояние
            })
            .start();
    }
    closeScene() {
        //traverse (функция threejs) - перебирает все дочерние объекты объекта scene 
        this.scene.traverse((object) => {
            if (object.name === "grid") return;

            if (object.material) {
                object.visible = false;
            }

        })

    }



}

// Привет, меня можно найти по адресу @vixkosla
// сверху основная логика приложения
// наслаждайтесь :D