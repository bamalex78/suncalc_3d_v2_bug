window.initTime = AppConfig.getInitialTime();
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
        year: '2025',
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
        return new Date(
            this._date.year,
            this._date.month - 1, // Месяцы в Date начинаются с 0
            this._date.day,
            window.currentTimeData.hours,
            window.currentTimeData.minutes
        )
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

function getLocalSunTimes(date, lat, lon, timeZoneOffset) {
    // Получаем времена в UTC
    const timesUTC = SunCalc.getTimes(date, lat, lon);

    // Вычисляем смещение локального времени в миллисекундах
    // getTimezoneOffset() возвращает в минутах смещение локального времени от UTC, поэтому умножаем на 60000
    const localOffsetMs = date.getTimezoneOffset() * 60000;
    // Смещение указанное в параметре (например, +10 часов) в миллисекундах
    const targetOffsetMs = timeZoneOffset * 60 * 60 * 1000;

    // Разница смещений, чтобы поправить время с учетом TZ
    const offsetDiffMs = targetOffsetMs + localOffsetMs;

    // Конвертируем UTC время в локальное с учетом указанного смещения
    function toLocalTime(utcDate) {
        if (!utcDate) return null;
        return new Date(utcDate.getTime() + offsetDiffMs);
    }

    const timesLocal = {};
    for (const [phase, time] of Object.entries(timesUTC)) {
        timesLocal[phase] = toLocalTime(time);
    }

    return timesLocal;
}


function startValues() {
    const date = window.initTime;
    const late = window.late
    const lon = window.lon
	const timeZoneOffset = AppConfig.location.timeZoneOffset;

    //const times = SunCalc.getTimes(date, late, lon);  console.log("times=",times);
	//const timeZoneOffset = 10; // для Владивостока UTC+10
	const times = getLocalSunTimes(date, late, lon, timeZoneOffset);  //с учетом локального времени
	//console.log("times111=",times); //с учетом локального времени
	//console.log("timeZoneOffset=",timeZoneOffset); 

    updateSlider(date);

    timeSlider.value = times.sunrise.getHours() * 60 + times.sunrise.getMinutes(); 
    currentValue = Number(timeSlider.value);
    
   /*  monthSelect.value = date.getMonth() + 1; */
    updateDays()

    //daySelect.value = date.getDate()
}

function updateSlider(date) {
    const late = window.late
    const lon = window.lon
	const timeZoneOffset = AppConfig.location.timeZoneOffset;

    //const times = SunCalc.getTimes(date, late, lon); 
	const times = getLocalSunTimes(date, late, lon, timeZoneOffset); //с учетом локального времени
	
    //границы слайдера времени
    const min = times.sunrise.getHours() * 60 + times.sunrise.getMinutes(); //время восхода в минутах
    const max = times.sunset.getHours() * 60 + times.sunset.getMinutes(); // время заката в минутах
  console.log("times.sunrise.getHours()=",times.sunrise.getHours()); console.log("times.sunset.getHours()=",times.sunset.getHours());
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

    // Изменяем значение
    window.currentTimeData.hours = hours;
    window.currentTimeData.minutes = minutes;
}






