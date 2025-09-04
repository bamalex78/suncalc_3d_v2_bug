window.initTime = AppConfig.getInitialTime();
window.initUTCTime = AppConfig.getInitialUTCTime();
window.timezoneOffset = AppConfig.timezone.offset;
window.late = AppConfig.location.latitude;
window.lon = AppConfig.location.longitude;
window.sceneConfig = AppConfig.scene
window.debug = AppConfig.debug

//console.log('TWEEN=',TWEEN)

/* const container = document.querySelector('.button-container')

container.innerHTML = `
    <div id="modal" class="modal hidden">
        <div class="modal-content">
        <span id="close-modal" class="close">&times;</span>
        <h2>Выбор даты и времени</h2>

        <div class="date-picker">
          <label for="month">Дата:</label>
          <select id="month"></select>
          <select id="day"></select>
        </div>

        <label for="time">Время:</label>
        <div class="time-slider-container">
          <span class="time-icon">🌅</span>
          <input type="range" id="time111111" min="0" max="24" step="0.25">
          <span class="time-icon">🌇</span>
        </div>
        <div id="time-display111111">00:00</div>
      </div>
    </div>
`
 */
let isStarted = 0;

/* document.getElementById('open-modal').addEventListener('click', function () {
    document.getElementById('modal').classList.toggle('hidden');

    if (!isStarted) {
        animate(); 
        isStarted = 1;
    }
}); */

// document.getElementById('close-modal').addEventListener('click', function () {
//     document.getElementById('modal').classList.add('hidden');
// });

window.currentDateData = {
    _date: {
        year: null,
        month: null,
        day: null
    },

    get year() {
        return this._date.year
    },

    get month() {
        return this._date.month
    },

    set month(value) {
        if (this._date.month !== value) {
            this._date.month = value;
            this._notifyChangeDate('month', value);
        }
    },

    get day() {
        return this._date.day
    },

    set day(value) {
        if (this._date.day !== value) {
            this._date.day = value;
            this._notifyChangeDate('day', value);
        }
    },

    _notifyChangeDate(property, value) {
        const event = new CustomEvent('dateChanged', {
            detail: {
                property,
                value
            }
        })

        window.dispatchEvent(event)
    },

    currentDate() {
        return new Date(Date.UTC(
            this._date.year,
            this._date.month - 1, // Месяцы в Date начинаются с 0
            this._date.day,
            window.currentTimeData.hours,
            window.currentTimeData.minutes
        ))
    }
}

window.currentTimeData = {
    _time: {
        hours: null,
        minutes: null
    },

    get hours() {
        return this._time.hours
    },

    set hours(value) {
        if (this._time.hours !== value) { // Проверяем, изменилось ли значение
            this._time.hours = value;
            this._notifyChangeTime('hours', value);
        }
    },

    get minutes() {
        return this._time.minutes
    },

    set minutes(value) {
        if (this._time.minutes !== value) { // Проверяем, изменилось ли значение
            this._time.minutes = value;
            this._notifyChangeTime('minutes', value);
        }
    },

    _notifyChangeTime(property, value) {
        const event = new CustomEvent('timeChanged', {
            detail: { property, value }
        });
        window.dispatchEvent(event);
    }
}



// Заполняем месяцы и дни
/* const months = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const monthSelect = document.getElementById("month");
const daySelect = document.getElementById("day"); */

const timeSlider = document.getElementById("time"); //слайдер времени
const timeDisplay = document.getElementById("time-display");  //отображение времени

/* months.forEach((month, index) => {
    let option = document.createElement("option");
    option.value = index + 1;
    option.textContent = month;
    monthSelect.appendChild(option);
}); */

let targetValue = window.initTime.getHours() * 60 + window.initTime.getMinutes(); //стартовое время - часы и минуты
let currentValue = 0
let i = 0;

startValues()
transferSliderValues();

timeSlider.addEventListener("input", (e) => {
    targetValue = e.target.value
});

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function animate() {
    // i++;

    // if (!(i % 1)) {

        const diff = targetValue - currentValue

        if (Math.abs(diff) > 0.05) {
            currentValue = lerp(currentValue, targetValue, 0.05);
            timeSlider.value = currentValue;
            transferSliderValues()
        }

        // i = 0;

    // }
    requestAnimationFrame(animate);
}

/* monthSelect.addEventListener('change', function (event) {
    updateDays()
    window.currentDateData.month = monthSelect.selectedIndex + 1;

    const date = window.currentDateData.currentDate()

    updateSlider(date)
}) */

/* daySelect.addEventListener('change', function (event) {
    window.currentDateData.day = daySelect.selectedIndex + 1;

    const date = window.currentDateData.currentDate()

    updateSlider(date)
}) */

function startValues() {
    const date = window.initUTCTime;
    const late = window.late
    const lon = window.lon

    const times = SunCalc.getTimes(date, late, lon)

    const localDate = convertToLocalTime(date)
    const localSunriseTime = convertToLocalTime(times.sunrise)

    window.currentDateData.month = date.getUTCMonth() + 1;
    window.currentDateData.day = date.getUTCDate();

    updateSlider(date);

    timeSlider.value = localSunriseTime.getUTCHours() * 60 + localSunriseTime.getUTCMinutes();
    currentValue = Number(timeSlider.value);
    
   /*  monthSelect.value = date.getMonth() + 1; */
    updateDays()

    //daySelect.value = date.getDate()
}

function updateSlider(date) {
    const late = window.late
    const lon = window.lon

    const times = SunCalc.getTimes(date, late, lon)
	
    //границы слайдера времени
    const localSunriseTime = convertToLocalTime(times.sunrise)
    const localSunsetTime = convertToLocalTime(times.sunset)

    const min = localSunriseTime.getUTCHours() * 60 + localSunriseTime.getUTCMinutes();
    const max = localSunsetTime.getUTCHours() * 60 + localSunsetTime.getUTCMinutes();

    if (min > timeSlider.value || timeSlider.value > max) {
        timeSlider.value = 12.0 * 60;
        transferSliderValues();
    }

    timeSlider.step = 1; //шаг слайдера - 1 минута
    timeSlider.min = min;
    timeSlider.max = max;
}

function updateDays() {
    //daySelect.innerHTML = "";
    //const daysInMonth = new Date(window.currentDateData.year, monthSelect.value, 0).getDate();
/*     for (let i = 1; i <= daysInMonth; i++) {
        let option = document.createElement("option");
        option.value = i;
        option.textContent = i;
        daySelect.appendChild(option);
    } */
}

function transferSliderValues() {
    let hours = Math.floor(timeSlider.value / 60);
    let minutes = (timeSlider.value % 60);
    const currentTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    timeDisplay.textContent = currentTime;

    const localDate = new Date(window.initUTCTime);
    localDate.setUTCHours(hours);
    localDate.setUTCMinutes(minutes);

    const UTCDate = convertToUTCTime(localDate)

    // Изменяем значение
    window.currentTimeData.hours = UTCDate.getUTCHours();
    window.currentTimeData.minutes = UTCDate.getUTCMinutes();
}

function convertToUTCTime(localDate) {
    // Конвертируем локальное время в UTC
    const UTCTime = new Date(localDate.getTime() - window.timezoneOffset * 60 * 60 * 1000);
    return UTCTime;
}

function convertToLocalTime(UTCDate) {
    // Конвертируем UTC время в локальное
    const localTime = new Date(UTCDate.getTime() + window.timezoneOffset * 60 * 60 * 1000);
    return localTime;
}






