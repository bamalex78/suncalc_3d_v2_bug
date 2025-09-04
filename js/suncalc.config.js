const AppConfig = {
    // Параметры
    initialTime: {
        year: 2025,
        month: 5, //отсчет месяца с 1, те 1 - январь, 2 февраль и тд
        day: 15,
        hours: 9,
        minutes: 30,
        seconds: 0
    },

    getInitialTime() {
        return new Date(
            this.initialTime.year,
            this.initialTime.month - 1,
            this.initialTime.day,
            this.initialTime.hours,
            this.initialTime.minutes,
            this.initialTime.seconds,
        )
    },

    getInitialUTCTime() {

        const UTCDate = new Date(this.getInitialTime().getTime() - (this.timezone.offset * 60 * 60 * 1000));

        return UTCDate;
    },

    // Географические координаты
    location: {
        latitude: 43.12173052865416,  // Широта (Владивосток)
        longitude: 131.90492215344227, // Долгота
    },

    timezone: {
        offset: 10 // для Владивостока UTC+10, Москва UTC+3
    },

    // Параметры сцены
    scene: {
        radius: 1500,
        rotation: -140, //поворот эклиптики вдоль оси Z для выставления ее в нужное место на панораме
        showLabelsForMultupleSuns: true, //подписи с промежуточным положениям солнца
        showLabelsForSunriseAndSunset: true,
        // scale: 1.2, // Масштаб всей сцены
        // bloomEffect: true // Включить эффект свечения
    },

    // Настройки отладки
    debug: {
        showAxes: false, // Показывать оси координат
        // fpsCounter: true // Показывать FPS
    }
};

// CONFIGURATION END