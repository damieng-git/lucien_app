const router = require('express').Router();
const { getWeather } = require('../services/weather');

router.get('/', async (req, res) => {
  try {
    const weather = await getWeather();
    res.json(weather);
  } catch (err) {
    res.json({ cities: [] });
  }
});

module.exports = router;
