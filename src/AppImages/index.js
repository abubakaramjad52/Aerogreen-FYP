export const AppImages = {
  auth: {
    headerFarm: require('../Images/Auth/auth_header_farm.jpg'),
  },
  banners: {
    cropDoctorHero: require('../Images/CropDoctor/banners/crop_doctor_hero.jpg'),
    gisSuitability: require('../Images/CropDoctor/banners/gis_suitability.jpg'),
    kitchenGardening: require('../Images/CropDoctor/banners/kitchen_gardening.jpg'),
    mandiRates: require('../Images/CropDoctor/banners/mandi_rates.jpg'),
  },
  diseases: {
    early_blight: require('../Images/CropDoctor/diseases/early_blight.jpg'),
  },
  deficiencies: {
    nitrogen_deficiency: require('../Images/CropDoctor/deficiencies/nitrogen_deficiency.jpg'),
    magnesium_deficiency: require('../Images/CropDoctor/deficiencies/magnesium_deficiency.jpg'),
  },
  healthy: {
    healthy_leaf: require('../Images/CropDoctor/healthy/healthy_leaf.jpg'),
  },
};

export function getCropDoctorReferenceImage(imageKey) {
  if (!imageKey) {
    return AppImages.banners.cropDoctorHero;
  }
  if (AppImages.diseases[imageKey]) {
    return AppImages.diseases[imageKey];
  }
  if (AppImages.deficiencies[imageKey]) {
    return AppImages.deficiencies[imageKey];
  }
  if (AppImages.healthy[imageKey]) {
    return AppImages.healthy[imageKey];
  }
  return AppImages.banners.cropDoctorHero;
}

export default AppImages;
