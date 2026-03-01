/* Weather service — OpenMeteo API (free, no key needed) */

const CITIES = [
  { name: 'Friedrichshain', lat: '52.5163', lon: '13.4542', tz: 'Europe/Berlin' },
  { name: 'Brest',   lat: '48.3904', lon: '-4.4861', tz: 'Europe/Paris' },
  { name: 'Laval',   lat: '48.0735', lon: '-0.7700', tz: 'Europe/Paris' },
];

let cache = null;
let cacheTime = 0;
const CACHE_TTL = 6 * 60 * 60 * 1000;

async function fetchCityWeather(city) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&daily=precipitation_sum,temperature_2m_max,weathercode&timezone=${city.tz}&forecast_days=2`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather API ${res.status} for ${city.name}`);
  const data = await res.json();
  const daily = data.daily || {};
  return {
    name: city.name,
    today: {
      temp: daily.temperature_2m_max?.[0],
      rain: daily.precipitation_sum?.[0],
      code: daily.weathercode?.[0],
    },
    tomorrow: {
      temp: daily.temperature_2m_max?.[1],
      rain: daily.precipitation_sum?.[1],
      code: daily.weathercode?.[1],
    },
  };
}

async function fetchAllWeather() {
  const now = Date.now();
  if (cache && (now - cacheTime) < CACHE_TTL) return cache;

  try {
    cache = await Promise.all(CITIES.map(fetchCityWeather));
    cacheTime = now;
    return cache;
  } catch (err) {
    console.error('Weather fetch error:', err.message);
    return cache || [];
  }
}

function getSuggestions(cityWeather) {
  if (!cityWeather?.today) return [];
  const suggestions = [];
  const { temp, rain } = cityWeather.today;

  if (rain > 5) {
    suggestions.push({ icon: '🌧️', text: 'Pluie prévue — rentrer le linge si dehors' });
  } else if (rain < 1 && temp > 18) {
    suggestions.push({ icon: '☀️', text: 'Beau temps — bon jour pour laver les vitres' });
  }
  if (temp < 5) {
    suggestions.push({ icon: '🥶', text: 'Froid — vérifier le chauffage' });
  }
  if (temp > 30) {
    suggestions.push({ icon: '🥵', text: 'Canicule — bien hydrater le chat' });
  }

  return suggestions;
}

function codeToIconAndDesc(code) {
  if (code == null || code === undefined) return { icon: '🌤️', desc: 'Variable' };
  if (code === 0) return { icon: '☀️', desc: 'Ensoleillé' };
  if (code >= 1 && code <= 3) return { icon: '☁️', desc: 'Partiellement nuageux' };
  if (code === 45 || code === 48) return { icon: '🌫️', desc: 'Brouillard' };
  if (code >= 51 && code <= 67) return { icon: '🌧️', desc: 'Pluie' };
  if (code >= 71 && code <= 77) return { icon: '❄️', desc: 'Neige' };
  if (code >= 80 && code <= 99) return { icon: '🌧️', desc: 'Averses' };
  return { icon: '🌤️', desc: 'Variable' };
}

async function getWeather() {
  const allWeather = await fetchAllWeather();
  if (!allWeather || allWeather.length === 0) {
    return { cities: [] };
  }

  const cities = allWeather.map(cw => {
    const today = cw.today;
    if (!today?.temp && today?.temp !== 0) {
      return { name: cw.name, temp: null, description: 'Indisponible', icon: '🌤️', suggestion: null };
    }
    const { icon, desc } = codeToIconAndDesc(today.code);
    const suggestions = getSuggestions(cw);
    return {
      name: cw.name,
      temp: today.temp,
      description: desc,
      icon,
      suggestion: suggestions.length > 0 ? suggestions[0].text : null,
    };
  });

  return { cities };
}

module.exports = { fetchAllWeather, getSuggestions, getWeather, CITIES };
