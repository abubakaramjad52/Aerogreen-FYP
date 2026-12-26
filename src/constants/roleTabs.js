// Keep child tab names distinct from MainStack routes.
export const garden = {
  home: 'GardenHome', plants: 'GardenPlants', doctor: 'GardenDoctor',
  weather: 'GardenWeather', profile: 'GardenProfile',
};
export const buyer = {
  home: 'BuyerHome', catalog: 'BuyerCatalog', saved: 'BuyerSaved',
  markets: 'BuyerMarkets', profile: 'BuyerProfile',
};

export const roleMenus = {
  home_gardener: [
    [garden.home, 'Home'], [garden.plants, 'Plant guides'], [garden.doctor, 'Crop Doctor'],
    [garden.weather, 'Weather'], [garden.profile, 'My profile'],
  ],
  agri_buyer: [
    [buyer.home, 'Home'], [buyer.catalog, 'Crop catalog'], [buyer.saved, 'Saved crops'],
    [buyer.markets, 'Mandi coverage'], [buyer.profile, 'My profile'],
  ],
};
