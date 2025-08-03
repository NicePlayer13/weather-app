const API_KEY = '86b3f445dbf8449e537c1646a63eeb4c';
const UNSPLASH_ACCESS_KEY = 'cfCUPb2zSeXtid7WYXkIYraWADDND5xJBIaMhIs_KUs';
let currentCityName = '';

let currentFocus = -1;
let currentLayer = 'temp_new';
let mapInstance;
let favorites = JSON.parse(localStorage.getItem("weather_favorites") || "[]");

// 🔁 Set active suggestion
function setActive(suggestions) {
  suggestions.forEach(el => el.classList.remove('active'));
  if (currentFocus >= 0 && currentFocus < suggestions.length) {
    suggestions[currentFocus].classList.add('active');
  }
}

// 🌍 Detect type: city, ZIP, or coordinates
function detectQueryType(input) {
  if (/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(input)) return 'coords';
  if (/^\d{4,6}$/.test(input)) return 'zip';
  return 'city';
}

// 🔍 Weather Fetch
async function getWeather(inputRaw) {
  const input = inputRaw || document.getElementById('cityInput').value;
  const resultDiv = document.getElementById('weatherResult');
  const forecastSection = document.getElementById('forecast');
  const mapSection = document.getElementById('weatherMap');
  const mapOverlay = document.getElementById('mapOverlay');
  const alertsBox = document.getElementById('alertsSection');
  const timeBox = document.getElementById('localTime');

  resultDiv.innerHTML = '';
  alertsBox.innerHTML = '';
  timeBox.innerHTML = '';
  document.getElementById('loader').style.display = 'block';
  forecastSection.style.display = 'none';
  mapSection.style.display = 'none';
  mapOverlay.style.display = 'none';
  alertsBox.style.display = 'none';

  try {
    let url;
    const type = detectQueryType(input);
    if (type === 'coords') {
      const [lat, lon] = input.split(',');
      url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
    } else if (type === 'zip') {
  url = `https://api.openweathermap.org/data/2.5/weather?zip=${input},us&units=metric&appid=${API_KEY}`;
}
 else {
      url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(input)}&units=metric&appid=${API_KEY}`;
    }

    const res = await fetch(url);
    const data = await res.json();

    if (data.cod !== 200) throw new Error(data.message);

    const icon = data.weather[0].icon;
    const condition = data.weather[0].main.toLowerCase();
    const cityName = data.name;
    currentCityName = cityName;
    const timezone = data.timezone;
    const dt = data.dt;

    resultDiv.innerHTML = `
  <h2>${cityName}, ${data.sys.country}</h2>
  <img src="https://openweathermap.org/img/wn/${icon}@2x.png" alt="icon" style="width: 60px;">
  <p>🌡️ ${data.main.temp}°C</p>
  <p>💧 ${data.main.humidity}%</p>
  <p>☁️ ${data.weather[0].description}</p>
  <button id="addToFavorites" class="favorite-btn">🤍 Add to Favorites</button>
`;
document.getElementById('addToFavorites').onclick = () => saveFavorite(cityName);
updateFavoriteButtons();

    // 🕓 Local time
    const local = new Date((dt + timezone) * 1000);
    timeBox.innerHTML = `🕓 Local time: ${local.toUTCString().slice(17, 25)} (UTC${timezone / 3600 >= 0 ? '+' : ''}${timezone / 3600})`;

    // 🚨 Weather alerts (One Call 2.5 is required for extended alerts)
    if (data.alerts && data.alerts.length > 0) {
      alertsBox.innerHTML = data.alerts.map(a => `<p>⚠️ ${a.event}: ${a.description}</p>`).join('');
      alertsBox.style.display = 'block';
    }

    // 🌦️ Effects
    if (condition.includes('rain')) startRainEffect(); else stopRainEffect();
 applySeasonalTheme();

    // 🔄 Load extras
    loadForecast(cityName);
    loadCityImage(cityName);
    loadWeatherMap(data.coord.lat, data.coord.lon);

    forecastSection.style.display = 'block';
    mapSection.style.display = 'block';
    mapOverlay.style.display = 'block';
    document.querySelector('.container').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    resultDiv.innerHTML = `❌ ${err.message}`;
    stopRainEffect();
  }

  document.getElementById('loader').style.display = 'none';
}
// 📅 3-Day Forecast
async function loadForecast(city) {
  const forecastContainer = document.getElementById('forecastCards');
  forecastContainer.innerHTML = '';

  try {
    const res = await fetch(`https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}`);
    const data = await res.json();
    const dailyForecasts = {};

    for (let entry of data.list) {
      const [date, time] = entry.dt_txt.split(' ');
      if (time.startsWith("12") && !dailyForecasts[date]) {
        dailyForecasts[date] = entry;
      }
      if (Object.keys(dailyForecasts).length >= 3) break;
    }

    for (const [date, forecast] of Object.entries(dailyForecasts)) {
      const card = document.createElement('div');
      card.className = 'forecast-card';
      card.innerHTML = `
        <strong>${new Date(date).toDateString().split(' ').slice(0, 3).join(' ')}</strong>
        <br>🌡️ ${forecast.main.temp}°C
        <br>☁️ ${forecast.weather[0].description}
      `;
      forecastContainer.appendChild(card);
    }
  } catch (err) {
    forecastContainer.innerHTML = '<p>Error loading forecast</p>';
    console.error(err);
  }
}
document.addEventListener('keydown', function(e) {
  const suggestions = document.querySelectorAll('#suggestions .suggestion');
  if (!suggestions.length) return;

  if (e.key === 'ArrowDown') {
    currentFocus++;
    if (currentFocus >= suggestions.length) currentFocus = 0;
    setActive(suggestions);
  }
  if (e.key === 'ArrowUp') {
    currentFocus--;
    if (currentFocus < 0) currentFocus = suggestions.length - 1;
    setActive(suggestions);
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    if (currentFocus > -1) {
      suggestions[currentFocus].click();
    }
  }
});

// 🖼️ City Background Image
async function loadCityImage(city) {
  try {
    const response = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(city)}&client_id=${UNSPLASH_ACCESS_KEY}&orientation=landscape&per_page=1`);
    const data = await response.json();
    const imageUrl = data.results.length ? data.results[0].urls.full : '';
    document.documentElement.style.setProperty('--city-bg', imageUrl ? `url('${imageUrl}')` : 'none');
  } catch (err) {
    document.documentElement.style.setProperty('--city-bg', 'none');
    console.error('City image failed:', err);
  }
}

// 🗺️ Weather Map with Layer
function loadWeatherMap(lat, lon) {
  const tileLayerURL = `https://tile.openweathermap.org/map/${currentLayer}/{z}/{x}/{y}.png?appid=${API_KEY}`;

  if (!mapInstance) {
    mapInstance = L.map('weatherMap').setView([lat, lon], 6);
  } else {
    mapInstance.setView([lat, lon], 6);
    mapInstance.eachLayer(layer => mapInstance.removeLayer(layer));
  }

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
  }).addTo(mapInstance);

  L.tileLayer(tileLayerURL, {
    attribution: '&copy; <a href="https://openweathermap.org/">OpenWeather</a>',
    maxZoom: 10
  }).addTo(mapInstance);

  L.marker([lat, lon])
    .addTo(mapInstance)
    .bindPopup(`<b>📍 Weather</b><br>Lat: ${lat.toFixed(2)}<br>Lon: ${lon.toFixed(2)}<br>🌡️ Layer: ${currentLayer}`)
    .openPopup();
}

function updateWeatherLayer(layerName) {
  currentLayer = layerName;
  const input = document.getElementById('cityInput').value;
  if (input) getWeather(input);
}
// 🔎 Autocomplete Suggestions (City or ZIP or Coordinates)
async function getSuggestions() {
  const query = document.getElementById('cityInput').value;
  const suggestionsBox = document.getElementById('suggestions');
  suggestionsBox.innerHTML = '';
  currentFocus = -1;

  if (!query || query.length < 1) return;

  try {
    const isCoordinates = query.includes(',');
    const isZip = /^\d{3,10}$/.test(query);

    if (isCoordinates) {
      const [lat, lon] = query.split(',').map(Number);
      const res = await fetch(`https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${API_KEY}`);
      const data = await res.json();
      if (data.length) addSuggestion(`${data[0].name}, ${data[0].country}`, data[0].name);
    } else if (isZip) {
  const res = await fetch(`https://api.openweathermap.org/geo/1.0/zip?zip=${query},DE&appid=${API_KEY}`);
  const data = await res.json();
  if (data && data.name) addSuggestion(`${data.name}, ${data.country}`, data.name);
}
 else {
      const res = await fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`);
      const data = await res.json();
      data.forEach(item => addSuggestion(`${item.name}, ${item.country}`, item.name));
    }
  } catch (err) {
    console.error('Suggestions failed:', err);
  }
}

function addSuggestion(label, cityName) {
  const div = document.createElement('div');
  div.className = 'suggestion';
  div.innerText = label;
  div.addEventListener('click', () => {
    document.getElementById('cityInput').value = cityName;
    document.getElementById('suggestions').innerHTML = '';
    getWeather(cityName);
  });
  document.getElementById('suggestions').appendChild(div);
}

// 🌧️ Rain Canvas Effect
function startRainEffect() {
  if (document.getElementById('rain-canvas')) return;

  const canvas = document.createElement('canvas');
  canvas.id = 'rain-canvas';
  Object.assign(canvas.style, {
    position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
    zIndex: -1, pointerEvents: 'none'
  });
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const drops = Array.from({ length: 200 }).map(() => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    l: Math.random() * 15 + 10,
    xs: -4 + Math.random() * 4 + 2,
    ys: Math.random() * 10 + 10
  }));

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(174,194,224,0.5)';
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    drops.forEach(d => {
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.xs, d.y + d.l);
      ctx.stroke();
    });
    move();
  }

  function move() {
    drops.forEach(d => {
      d.x += d.xs;
      d.y += d.ys;
      if (d.x > canvas.width || d.y > canvas.height) {
        d.x = Math.random() * canvas.width;
        d.y = -20;
      }
    });
  }

  function animate() {
    draw();
    requestAnimationFrame(animate);
  }

  animate();
}

function stopRainEffect() {
  const canvas = document.getElementById('rain-canvas');
  if (canvas) canvas.remove();
}

// 🌍 Multilingual UI
function setLanguage(lang) {
  const labels = {
    en: {
      enterCity: "Enter a city...",
      forecast: "3-Day Forecast",
      temp: "Temperature",
      clouds: "Clouds",
      rain: "Precipitation"
    },
    de: {
      enterCity: "Stadt eingeben...",
      forecast: "3-Tage-Vorhersage",
      temp: "Temperatur",
      clouds: "Wolken",
      rain: "Niederschlag"
    },
    ar: {
      enterCity: "أدخل مدينة...",
      forecast: "توقع ٣ أيام",
      temp: "درجة الحرارة",
      clouds: "الغيوم",
      rain: "هطول الأمطار"
    }
  };

  const l = labels[lang] || labels.en;
  document.getElementById('cityInput').placeholder = l.enterCity;
  document.querySelector('#forecast h3').innerText = l.forecast;
  document.querySelector("#layerSelect option[value='temp_new']").innerText = `🌡️ ${l.temp}`;
  document.querySelector("#layerSelect option[value='clouds_new']").innerText = `☁️ ${l.clouds}`;
  document.querySelector("#layerSelect option[value='precipitation_new']").innerText = `🌧️ ${l.rain}`;
}

// 🎨 Seasonal Theme (based on month)
function applySeasonalTheme() {
  const month = new Date().getMonth();
  let bgColor = '#0072ff';

  if ([11, 0, 1].includes(month)) bgColor = '#3366cc';       // Winter
  else if ([2, 3, 4].includes(month)) bgColor = '#55cc66';   // Spring
  else if ([5, 6, 7].includes(month)) bgColor = '#ffaa00';   // Summer
  else if ([8, 9, 10].includes(month)) bgColor = '#cc6600';  // Autumn

  document.body.style.background = `linear-gradient(135deg, ${bgColor}, #002244)`;
}

// 💾 Favorite Cities
function saveFavorite(city) {
  let favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
  if (!favorites.includes(city)) {
    favorites.push(city);
    localStorage.setItem('favorites', JSON.stringify(favorites));
    updateFavoriteButtons();
        loadFavorites(); // <-- refresh favorites display

  }
}

function loadFavorites() {
  const favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
  const favContainer = document.getElementById('favorites');
  favContainer.innerHTML = '';
  favorites.forEach(city => {
    const btn = document.createElement('button');
    btn.innerText = `❤️ ${city}`;
    btn.onclick = () => {
      document.getElementById('cityInput').value = city;
      getWeather(city);
    };
    favContainer.appendChild(btn);
  });
}

function updateFavoriteButtons() {
const city = currentCityName;
  const favBtn = document.getElementById('addToFavorites');
  let favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
  favBtn.innerText = favorites.includes(city) ? '❤️ Favorited' : '🤍 Add to Favorites';
}

// 🚀 Init
window.addEventListener('DOMContentLoaded', () => {
  applySeasonalTheme();
  setLanguage('en'); // or 'de' or 'ar'
  loadFavorites();
});
