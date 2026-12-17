"""Seed all 11 plant diseases and 10 nutrient deficiencies for AI Crop Doctor."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.crop_doctor import NutrientDeficiency, PlantDisease

PLANT_DISEASES = [
    {
        "code": "early_blight",
        "name": "Early Blight",
        "pathogen_type": "fungal",
        "scientific_name": "Alternaria solani",
        "short_description": "Fungal foliage disease producing dark brown target-ring spots starting on lower, older leaves.",
        "affected_crops": ["Tomato", "Potato", "Eggplant"],
        "affected_parts": ["Leaf", "Stem", "Fruit"],
        "symptoms": [
            "Dark brown to black spots with concentric target-like rings on older leaves",
            "Yellow halo surrounding necrotic leaf lesions",
            "Progressive defoliation from the lower canopy upward",
        ],
        "causes": [
            "Alternaria solani fungal spores overwintering in crop debris or soil",
            "Warm temperatures (24–29°C) combined with overhead irrigation or heavy dew",
            "Nutrient-stressed or densely planted canopies with poor airflow",
        ],
        "recommended_next_steps": [
            "Inspect adjacent plants and lower canopy leaves across the field block",
            "Review irrigation timing to avoid prolonged leaf wetness overnight",
            "Consult a local agricultural extension officer before selecting a targeted fungicide",
        ],
        "preventive_guidance": [
            "Rotate solanaceous crops on a 2–3 year cycle",
            "Remove infected crop residues after harvest and use drip or furrow irrigation",
            "Maintain adequate spacing and balanced plant nutrition",
        ],
        "image_key": "early_blight",
        "reference_source": "FAO Plant Production & Protection / PARC Plant Pathology Guidelines",
    },
    {
        "code": "late_blight",
        "name": "Late Blight",
        "pathogen_type": "oomycete",
        "scientific_name": "Phytophthora infestans",
        "short_description": "Rapidly spreading water-soaked blight causing dark irregular lesions under cool, humid weather.",
        "affected_crops": ["Potato", "Tomato"],
        "affected_parts": ["Leaf", "Stem", "Fruit", "Whole Plant"],
        "symptoms": [
            "Irregular pale-green to dark water-soaked patches on leaf tips and margins",
            "White fuzzy sporangial growth on leaf undersides during humid mornings",
            "Rapid stem blackening and firm brown rot on tubers or fruits",
        ],
        "causes": [
            "Phytophthora infestans oomycete spreading via wind-borne sporangia",
            "Cool nights (10–18°C), fog, prolonged rain, or >90% relative humidity",
            "Infected volunteer potato tubers or cull piles nearby",
        ],
        "recommended_next_steps": [
            "Scout the entire field immediately because late blight progresses rapidly in wet weather",
            "Verify diagnosis with a regional plant pathology lab or extension specialist",
            "Isolate severely infected patches and avoid working through wet foliage",
        ],
        "preventive_guidance": [
            "Plant certified disease-free seed tubers and tolerant varieties",
            "Eliminate volunteer plants and hill potato ridges properly",
            "Monitor humidity forecasts closely during winter/spring fog spells",
        ],
        "image_key": "early_blight",
        "reference_source": "CIP International Potato Center & PARC Potato Blight Advisory",
    },
    {
        "code": "leaf_spot",
        "name": "Leaf Spot (Cercospora / Septoria)",
        "pathogen_type": "fungal",
        "scientific_name": "Cercospora spp. / Septoria spp.",
        "short_description": "Small circular gray-to-tan spots with dark borders scattered across mature leaves.",
        "affected_crops": ["Tomato", "Spinach", "Cotton", "Okra", "Chili"],
        "affected_parts": ["Leaf"],
        "symptoms": [
            "Numerous small circular lesions with light gray or tan centers and dark brown margins",
            "Coalescing spots causing yellowing and premature leaf drop",
            "Symptoms typically start on lower leaves splashed by soil water",
        ],
        "causes": [
            "Rain splash or overhead irrigation carrying spores from soil debris to leaves",
            "Warm, humid conditions and dense weed host populations",
        ],
        "recommended_next_steps": [
            "Remove heavily spotted lower leaves to reduce local spore load",
            "Switch from overhead sprinkling to root-zone irrigation where feasible",
            "Seek agronomist confirmation if defoliation exceeds 15–20%",
        ],
        "preventive_guidance": [
            "Mulch soil surface to prevent soil-to-leaf water splash",
            "Sanitize pruning tools and rotate away from susceptible host families",
        ],
        "image_key": "early_blight",
        "reference_source": "CABI Crop Protection Compendium & PARC Horticulture",
    },
    {
        "code": "powdery_mildew",
        "name": "Powdery Mildew",
        "pathogen_type": "fungal",
        "scientific_name": "Erysiphales (Oidium / Podosphaera spp.)",
        "short_description": "Superficial white flour-like powdery fungal patches on upper leaf surfaces and tender shoots.",
        "affected_crops": ["Wheat", "Pea", "Cucumber", "Mango", "Okra", "Melon"],
        "affected_parts": ["Leaf", "Stem", "Flower"],
        "symptoms": [
            "White to grayish dusty powdery spots on upper leaf surfaces and stems",
            "Leaf curling, distortion, and premature senescence under heavy infection",
            "Reduced flowering and fruit sunscald if canopy thins",
        ],
        "causes": [
            "Airborne conidia thriving in warm days, cool nights, and moderate humidity without free water",
            "Shaded canopies and excessive nitrogen lush growth",
        ],
        "recommended_next_steps": [
            "Assess upper and shaded leaves across several plants to gauge spread",
            "Avoid excess nitrogen top-dressing that promotes tender susceptible tissue",
            "Confirm management options with a qualified agricultural advisor",
        ],
        "preventive_guidance": [
            "Choose resistant crop varieties and avoid overcrowded sowing",
            "Prune shaded interior foliage in orchards and trellised vegetables",
        ],
        "image_key": "early_blight",
        "reference_source": "FAO Integrated Pest Management & PARC Crop Protection",
    },
    {
        "code": "downy_mildew",
        "name": "Downy Mildew",
        "pathogen_type": "oomycete",
        "scientific_name": "Pseudoperonospora / Peronospora spp.",
        "short_description": "Angular yellow patches bounded by leaf veins on top with purplish-gray fuzz underneath.",
        "affected_crops": ["Onion", "Cucumber", "Melon", "Spinach", "Mustard"],
        "affected_parts": ["Leaf"],
        "symptoms": [
            "Pale green to yellow angular spots bounded by leaf veins on the upper leaf surface",
            "Grayish-purple downy spore growth on the lower leaf surface in cool, damp mornings",
            "Rapid browning and collapse of affected leaves",
        ],
        "causes": [
            "Cool-to-mild temperatures with prolonged morning dew or frequent rainfall",
            "Wind-dispersed oomycete spores from nearby infected cucurbits or brassicas",
        ],
        "recommended_next_steps": [
            "Inspect leaf undersides early in the morning for grayish-purple sporulation",
            "Improve drainage and air movement across beds",
            "Consult local extension services because downy mildew requires different control than powdery mildew",
        ],
        "preventive_guidance": [
            "Irrigate early in the day so foliage dries rapidly",
            "Avoid planting new cucurbit blocks downwind from older infected crops",
        ],
        "image_key": "early_blight",
        "reference_source": "CABI Plantwise Knowledge Bank",
    },
    {
        "code": "leaf_rust",
        "name": "Leaf Rust (Stripe / Brown Rust)",
        "pathogen_type": "fungal",
        "scientific_name": "Puccinia triticina / Puccinia striiformis",
        "short_description": "Orange-brown or yellow powdery pustules erupting on cereal leaves that rub off on fingers.",
        "affected_crops": ["Wheat", "Barley", "Maize", "Sunflower"],
        "affected_parts": ["Leaf", "Stem"],
        "symptoms": [
            "Small round orange-brown pustules (leaf rust) or yellow stripes (stripe rust) on leaves",
            "Powdery rust-colored spores rubbing off onto hands when touched",
            "Shriveled grain filling if flag leaf infection occurs early",
        ],
        "causes": [
            "Wind-borne urediniospores arriving across regional cereal belts",
            "Susceptible wheat cultivars combined with cool-to-warm moist spring mornings",
        ],
        "recommended_next_steps": [
            "Check flag leaves across multiple field points to distinguish stripe vs brown rust",
            "Report suspected wheat rust outbreaks to district agriculture extension offices",
            "Follow provincial wheat rust threshold advisories before spraying",
        ],
        "preventive_guidance": [
            "Sow rust-resistant PARC / provincial approved wheat varieties",
            "Avoid late sowing and eliminate volunteer wheat during the off-season",
        ],
        "image_key": "early_blight",
        "reference_source": "CIMMYT / PARC National Wheat Rust Surveillance Guidelines",
    },
    {
        "code": "bacterial_spot",
        "name": "Bacterial Spot",
        "pathogen_type": "bacterial",
        "scientific_name": "Xanthomonas spp.",
        "short_description": "Small dark water-soaked greasy spots on leaves and raised scabby lesions on fruit.",
        "affected_crops": ["Chili", "Tomato", "Cotton"],
        "affected_parts": ["Leaf", "Stem", "Fruit"],
        "symptoms": [
            "Small dark-brown to black water-soaked spots that appear greasy on leaf undersides",
            "Shot-hole tearing as spots dry, plus raised corky scabs on fruits",
            "Severe leaf yellowing and drop following wind-driven rain",
        ],
        "causes": [
            "Contaminated seed, transplants, or crop debris harboring Xanthomonas bacteria",
            "Warm rainy weather and wind-driven water splash entering leaf stomata or wounds",
        ],
        "recommended_next_steps": [
            "Do not apply fungicides alone — bacterial infections require distinct management",
            "Avoid pruning or harvesting while foliage is wet to stop mechanical spread",
            "Verify with a diagnostic lab because early symptoms resemble fungal leaf spot",
        ],
        "preventive_guidance": [
            "Use certified pathogen-free seed and sanitized nursery trays",
            "Rotate away from peppers and tomatoes for at least 2 years",
        ],
        "image_key": "early_blight",
        "reference_source": "FAO Vegetable IPM & CABI Plantwise",
    },
    {
        "code": "anthracnose",
        "name": "Anthracnose",
        "pathogen_type": "fungal",
        "scientific_name": "Colletotrichum spp.",
        "short_description": "Sunken circular dark lesions on fruits and dark vein-associated necrotic blotches on leaves.",
        "affected_crops": ["Chili", "Mango", "Tomato", "Beans", "Melon"],
        "affected_parts": ["Fruit", "Leaf", "Stem"],
        "symptoms": [
            "Sunken circular water-soaked spots on ripening fruits with dark or salmon spore rings",
            "Dark necrotic blotches along leaf veins and twig dieback in orchards",
            "Post-harvest fruit rot during warm, humid storage",
        ],
        "causes": [
            "Colletotrichum fungi favored by warm monsoon rain and high humidity",
            "Splashing rain moving spores from mummified fruit or infected twigs",
        ],
        "recommended_next_steps": [
            "Harvest and separate visibly affected fruits promptly to protect clean produce",
            "Check canopy ventilation and post-harvest handling moisture",
            "Consult a horticulture specialist for orchard or chili dieback control",
        ],
        "preventive_guidance": [
            "Prune dead twigs, collect fallen fruit, and avoid harvesting wet produce",
            "Use clean seed and well-drained raised beds",
        ],
        "image_key": "early_blight",
        "reference_source": "PARC Horticulture & CABI Crop Compendium",
    },
    {
        "code": "mosaic_virus",
        "name": "Mosaic Virus (CLCuV / TMV / CMV)",
        "pathogen_type": "viral",
        "scientific_name": "Begomovirus / Tobamovirus / Cucumovirus",
        "short_description": "Mottled light-and-dark green leaf patterns, curling, vein thickening, and stunted growth.",
        "affected_crops": ["Cotton", "Tomato", "Chili", "Okra", "Cucumber"],
        "affected_parts": ["Leaf", "Whole Plant"],
        "symptoms": [
            "Irregular light-green and yellow mosaic mottling across young leaves",
            "Upward or downward leaf curling, puckering, and vein thickening",
            "Stunted plant height and distorted or reduced fruit set",
        ],
        "causes": [
            "Sap-sucking insect vectors such as whiteflies, aphids, and thrips",
            "Mechanical transfer on hands or tools (for TMV) and infected weed hosts",
        ],
        "recommended_next_steps": [
            "Note that viral infections cannot be cured with fungicides or bactericides",
            "Inspect leaf undersides for whiteflies or aphids and manage vector pressure",
            "Rogue heavily stunted early-stage plants carefully to reduce field-wide spread",
        ],
        "preventive_guidance": [
            "Plant virus-tolerant hybrids and use insect-proof netting in nurseries",
            "Remove weed reservoirs along field bunds and wash hands/tools between blocks",
        ],
        "image_key": "early_blight",
        "reference_source": "CCRI Multan & PARC Virology Extension Bulletins",
    },
    {
        "code": "fusarium_wilt",
        "name": "Fusarium Wilt",
        "pathogen_type": "soilborne_fungal",
        "scientific_name": "Fusarium oxysporum",
        "short_description": "Soil-borne vascular wilt causing one-sided yellowing, daytime drooping, and brown stem xylem.",
        "affected_crops": ["Tomato", "Chickpea", "Cotton", "Melon", "Chili"],
        "affected_parts": ["Stem", "Whole Plant", "Leaf"],
        "symptoms": [
            "Yellowing and wilting often starting on one side of a stem or lower branch",
            "Wilting during warm afternoon hours even when soil moisture is adequate",
            "Dark brown discoloration inside the lower stem vascular ring when sliced lengthwise",
        ],
        "causes": [
            "Soil-borne Fusarium oxysporum blocking water-conducting xylem vessels",
            "Warm soil temperatures, acidic-to-neutral compacted soils, and root-knot nematode wounds",
        ],
        "recommended_next_steps": [
            "Check soil moisture first to distinguish vascular wilt from simple drought stress",
            "Inspect lower stem vascular tissue with an agricultural officer for confirmation",
            "Avoid moving soil or irrigation runoff from affected beds to clean fields",
        ],
        "preventive_guidance": [
            "Use Fusarium-resistant varieties (e.g., F1/F2 resistant seed) and long crop rotations",
            "Improve soil drainage and manage root-knot nematodes",
        ],
        "image_key": "early_blight",
        "reference_source": "FAO Soilborne Disease Management & PARC Pulses/Vegetables",
    },
    {
        "code": "root_rot",
        "name": "Root Rot",
        "pathogen_type": "soilborne_fungal",
        "scientific_name": "Rhizoctonia / Pythium / Macrophomina spp.",
        "short_description": "Decay of feeder roots and collar tissue leading to dull yellowing, stunting, and sudden collapse.",
        "affected_crops": ["Cotton", "Chickpea", "Wheat", "Chili", "Vegetables"],
        "affected_parts": ["Whole Plant", "Stem"],
        "symptoms": [
            "Stunted growth, dull yellowing, and sudden wilting in waterlogged patches",
            "Soft dark-brown or blackened roots whose outer cortex easily slips off",
            "Dark sunken lesions at the soil-line stem collar",
        ],
        "causes": [
            "Standing water, poor soil drainage, or over-irrigation suffocating roots",
            "Soil-borne Pythium, Rhizoctonia, or Macrophomina pathogens",
        ],
        "recommended_next_steps": [
            "Check soil drainage and immediately reduce ponding around affected rows",
            "Gently dig up one affected plant to inspect root color and collar tissue",
            "Consult an agronomist for soil drainage remediation and seed-treatment planning next cycle",
        ],
        "preventive_guidance": [
            "Laser-level fields and sow sensitive crops on raised beds/ridges",
            "Avoid excessive irrigation during cool or heavy-clay conditions",
        ],
        "image_key": "early_blight",
        "reference_source": "PARC Soil & Plant Health Manual",
    },
]

NUTRIENT_DEFICIENCIES = [
    {
        "code": "nitrogen_deficiency",
        "nutrient_symbol": "N",
        "name": "Nitrogen Deficiency",
        "mobility_class": "mobile",
        "short_description": "Uniform pale green to yellow chlorosis starting on older lower leaves with slowed vegetative growth.",
        "primary_leaf_zone": "Older / lower leaves first (mobile nutrient)",
        "symptoms": [
            "Uniform yellowing (chlorosis) beginning on older lower leaves and progressing from tips along the midrib",
            "Pale green foliage overall and reduced stem vigor",
            "Thin tillering in cereals and premature drying of lower leaves",
        ],
        "causes": [
            "Insufficient available soil nitrogen or leaching after heavy rain/flood irrigation",
            "Low soil organic matter typical in arid alluvial plains",
            "Waterlogged anaerobic soil slowing root nitrogen uptake",
        ],
        "recommended_next_steps": [
            "Review soil nutrient availability and recent basal/top-dress fertilizer logs",
            "Confirm through a laboratory soil test or leaf tissue analysis",
            "Follow crop-specific split nitrogen recommendations from local extension guides",
        ],
        "preventive_guidance": [
            "Apply nitrogen in split doses aligned with critical crop growth stages",
            "Incorporate compost, green manure, or legume rotations to raise organic matter",
        ],
        "image_key": "nitrogen_deficiency",
        "reference_source": "FAO Fertilizer & Plant Nutrition Bulletin / PARC Soil Fertility",
    },
    {
        "code": "phosphorus_deficiency",
        "nutrient_symbol": "P",
        "name": "Phosphorus Deficiency",
        "mobility_class": "mobile",
        "short_description": "Stunted plants with dark dull green foliage and reddish-purple tinting on older leaves and stems.",
        "primary_leaf_zone": "Older leaves & lower stems",
        "symptoms": [
            "Dark bluish-green foliage developing reddish-purple undersides or margins on older leaves",
            "Delayed root establishment, weak tillering, and delayed flowering/maturity",
            "Overall stunted stature compared with adjacent healthy rows",
        ],
        "causes": [
            "High soil pH (alkaline calcareous soils in Pakistan) locking phosphorus as insoluble calcium phosphate",
            "Cool early-season soil temperatures limiting root P diffusion",
            "Omission of basal phosphatic fertilizer at sowing",
        ],
        "recommended_next_steps": [
            "Test soil Olsen-P and soil pH before applying additional phosphorus",
            "Check for root compaction or cold-soil stress in young seedlings",
            "Plan band-placed basal phosphorus with organic matter for the next sowing",
        ],
        "preventive_guidance": [
            "Place phosphorus near the root zone at sowing rather than surface broadcasting",
            "Combine phosphatic inputs with farmyard manure to reduce alkaline fixation",
        ],
        "image_key": "nitrogen_deficiency",
        "reference_source": "NFDC Pakistan Soil Fertility Guidelines & FAO",
    },
    {
        "code": "potassium_deficiency",
        "nutrient_symbol": "K",
        "name": "Potassium Deficiency",
        "mobility_class": "mobile",
        "short_description": "Yellowing and brown scorching along the outer edges (margins) of older leaves with weak stalks.",
        "primary_leaf_zone": "Margins & tips of older leaves",
        "symptoms": [
            "Yellowing followed by brown dry scorching along the outer margins of older leaves",
            "Weak stems prone to lodging in wheat, maize, and sugarcane",
            "Poor fruit quality, smaller tubers, and reduced drought tolerance",
        ],
        "causes": [
            "Light sandy soils or intensive continuous cropping without potassium replenishment",
            "High calcium or magnesium antagonism restricting root K uptake",
        ],
        "recommended_next_steps": [
            "Verify exchangeable soil potassium through laboratory testing",
            "Distinguish marginal leaf scorch from soil salinity (EC) burn",
            "Consult crop-specific potash guidelines especially for potato, sugarcane, and fruits",
        ],
        "preventive_guidance": [
            "Return crop straw/residues where practical and include balanced K in tuber/cash crop plans",
            "Monitor soil salinity alongside potassium fertility",
        ],
        "image_key": "nitrogen_deficiency",
        "reference_source": "FAO Plant Nutrition Guide & PARC",
    },
    {
        "code": "magnesium_deficiency",
        "nutrient_symbol": "Mg",
        "name": "Magnesium Deficiency",
        "mobility_class": "mobile",
        "short_description": "Yellowing between leaf veins (interveinal chlorosis) while veins stay green on older leaves.",
        "primary_leaf_zone": "Older leaves first (green veins, yellow between veins)",
        "symptoms": [
            "Distinct yellowing between leaf veins (interveinal chlorosis) while veins remain green",
            "Symptoms appear first on older lower leaves before advancing upward",
            "Occasional reddish-brown spots or upward leaf curling in severe deficiency",
        ],
        "causes": [
            "Leached sandy soils or high potassium/calcium competition reducing Mg uptake",
            "Imbalanced soil pH affecting cation exchange availability",
        ],
        "recommended_next_steps": [
            "Review soil pH and exchangeable Mg/K ratios via soil testing",
            "Confirm magnesium availability through laboratory soil or tissue analysis",
            "Seek crop-specific nutrient guidance before applying magnesium amendments",
        ],
        "preventive_guidance": [
            "Avoid excessive single-nutrient potassium applications without soil testing",
            "Maintain organic matter to improve soil cation holding capacity",
        ],
        "image_key": "magnesium_deficiency",
        "reference_source": "FAO Plant Nutrition Manual & IPNI Deficiency Atlas",
    },
    {
        "code": "calcium_deficiency",
        "nutrient_symbol": "Ca",
        "name": "Calcium Deficiency",
        "mobility_class": "immobile",
        "short_description": "Distorted hooked young leaves, dying growing tips, and blossom-end rot on developing fruits.",
        "primary_leaf_zone": "Youngest leaves, shoot tips & developing fruits",
        "symptoms": [
            "Distorted, hooked, or necrotic margins on newly emerging leaves",
            "Death of terminal shoot tips and dark sunken blossom-end rot on tomato/chili fruits",
            "Poor root tip branching",
        ],
        "causes": [
            "Erratic irrigation (wet-dry cycles) interrupting transpiration-driven calcium movement",
            "High soil salinity or excessive ammonium/potassium competing with calcium",
        ],
        "recommended_next_steps": [
            "Stabilize irrigation intervals so root-zone moisture remains consistent",
            "Test soil salinity (EC), SAR, and soluble calcium levels",
            "Consult horticultural guidance before applying foliar calcium sprays",
        ],
        "preventive_guidance": [
            "Maintain steady irrigation and mulching during hot flowering/fruiting periods",
            "Avoid over-applying ammonium fertilizers during fruiting stages",
        ],
        "image_key": "magnesium_deficiency",
        "reference_source": "FAO Vegetable Nutrition & Extension Manuals",
    },
    {
        "code": "iron_deficiency",
        "nutrient_symbol": "Fe",
        "name": "Iron Deficiency",
        "mobility_class": "immobile",
        "short_description": "Sharp interveinal yellowing on the youngest upper leaves with fine green vein networks.",
        "primary_leaf_zone": "Youngest / upper leaves first (immobile nutrient)",
        "symptoms": [
            "Bright yellow to near-white leaf blades with a crisp network of dark green veins",
            "Symptoms appear first on the youngest expanding leaves at the top of the plant",
            "Leaf margins may scorch under severe prolonged chlorosis",
        ],
        "causes": [
            "High alkaline/calcareous soil pH (>7.8) common across Pakistan reducing iron solubility",
            "Waterlogged or poorly aerated soils with high bicarbonate irrigation water",
        ],
        "recommended_next_steps": [
            "Check soil pH and irrigation water bicarbonate levels through lab testing",
            "Improve soil aeration and avoid standing water around sensitive fruit trees or vegetables",
            "Consult an agronomist regarding chelated iron options suitable for alkaline soils",
        ],
        "preventive_guidance": [
            "Incorporate organic compost to buffer calcareous rhizosphere pH",
            "Select iron-efficient rootstocks/cultivars on high-pH calcareous soils",
        ],
        "image_key": "magnesium_deficiency",
        "reference_source": "PARC Micronutrient Research & FAO",
    },
    {
        "code": "zinc_deficiency",
        "nutrient_symbol": "Zn",
        "name": "Zinc Deficiency",
        "mobility_class": "partially_mobile",
        "short_description": "Shortened internodes, small narrow leaves (little-leaf), and pale bands along midribs.",
        "primary_leaf_zone": "Young to middle leaves & shoot internodes",
        "symptoms": [
            "Small, narrow, clustered leaves ('little-leaf' or rosetting) with shortened internodes",
            "Broad pale yellow or whitish bands parallel to the midrib in maize and rice",
            "Bronzing or rusty spots on rice leaves (Khaira symptom) 2–4 weeks after transplanting",
        ],
        "causes": [
            "Widespread in alkaline calcareous Pakistani soils with low organic matter",
            "High soil phosphorus applications further suppressing zinc availability",
            "Flooded paddy conditions reducing zinc solubility",
        ],
        "recommended_next_steps": [
            "Confirm DTPA-extractable soil zinc through a district soil fertility lab",
            "Review whether basal zinc was included in rice, wheat, or citrus nutrition plans",
            "Follow provincial extension dosage recommendations to avoid excess application",
        ],
        "preventive_guidance": [
            "Test soil micronutrients every 2–3 seasons, especially in rice-wheat rotations",
            "Build soil organic carbon with manure or crop residue incorporation",
        ],
        "image_key": "magnesium_deficiency",
        "reference_source": "NFDC Pakistan Micronutrient Atlas & PARC Rice Program",
    },
    {
        "code": "sulfur_deficiency",
        "nutrient_symbol": "S",
        "name": "Sulfur Deficiency",
        "mobility_class": "immobile",
        "short_description": "Uniform pale yellow-green color appearing first on younger upper leaves (unlike nitrogen).",
        "primary_leaf_zone": "Younger / upper leaves first",
        "symptoms": [
            "Uniform pale green to yellow coloration appearing first on young upper leaves",
            "Slender stems and reduced oilseed/pod development in mustard and canola",
            "Often confused with nitrogen deficiency, but affects upper foliage first",
        ],
        "causes": [
            "Continuous use of sulfur-free high-analysis fertilizers (urea/DAP) on sandy soils",
            "Low organic matter and high sulfate leaching after heavy rain",
        ],
        "recommended_next_steps": [
            "Compare upper vs lower leaves carefully to distinguish sulfur from nitrogen deficiency",
            "Confirm soil sulfate status via laboratory testing",
            "Seek crop-specific sulfur guidance particularly for oilseeds, onions, and pulses",
        ],
        "preventive_guidance": [
            "Include sulfur-bearing amendments where soil tests confirm deficiency in oilseed rotations",
        ],
        "image_key": "nitrogen_deficiency",
        "reference_source": "FAO Soil Fertility & Oilseed Nutrition Guides",
    },
    {
        "code": "boron_deficiency",
        "nutrient_symbol": "B",
        "name": "Boron Deficiency",
        "mobility_class": "immobile",
        "short_description": "Brittle distorted growing tips, hollow stems, poor pollination, and deformed fruit or grain.",
        "primary_leaf_zone": "Growing tips, flowers & developing fruits",
        "symptoms": [
            "Thickened, brittle, curled young leaves and dieback of terminal growing points",
            "Poor flower pollination, shedding of cotton squares/bolls, or empty wheat spikelets",
            "Hollow or corky stems and cracked, misshapen fruits or tubers",
        ],
        "causes": [
            "Calcareous alkaline soils, sandy low-organic soils, or prolonged dry spells",
            "High soil pH reducing boron mobility to flowers and tips",
        ],
        "recommended_next_steps": [
            "Confirm soil boron via laboratory test — boron has a narrow safe margin before toxicity",
            "Consult an agronomist before applying any boron amendment",
        ],
        "preventive_guidance": [
            "Avoid guessing boron doses; apply only when confirmed by soil/tissue analysis",
            "Maintain consistent moisture during flowering stages",
        ],
        "image_key": "magnesium_deficiency",
        "reference_source": "PARC Cotton & Wheat Micronutrient Bulletins",
    },
    {
        "code": "manganese_deficiency",
        "nutrient_symbol": "Mn",
        "name": "Manganese Deficiency",
        "mobility_class": "immobile",
        "short_description": "Checkered interveinal chlorosis on young leaves accompanied by tiny gray-tan necrotic flecks.",
        "primary_leaf_zone": "Young to recently matured leaves",
        "symptoms": [
            "Interveinal yellowing on younger leaves with green veins and small gray-tan sunken specks",
            "Gray speck streaks on cereal leaves (oats/wheat) and reduced vigor",
            "More pronounced in loose, dry, high-pH calcareous soils",
        ],
        "causes": [
            "Alkaline soil pH (>7.5) oxidizing manganese into unavailable forms",
            "High soil organic matter combined with high pH and poor seedbed consolidation",
        ],
        "recommended_next_steps": [
            "Verify soil pH and DTPA-manganese via laboratory analysis",
            "Differentiate from iron deficiency (manganese often shows small tan necrotic specks)",
            "Consult local extension advisory for crop-appropriate foliar confirmation",
        ],
        "preventive_guidance": [
            "Avoid over-liming and maintain balanced soil moisture and structure",
        ],
        "image_key": "magnesium_deficiency",
        "reference_source": "IPNI Crop Nutrition & FAO Reference Guides",
    },
]


def seed_crop_doctor_reference_data(db: Session) -> dict[str, int]:
    diseases_added = 0
    for item in PLANT_DISEASES:
        exists = db.scalar(select(PlantDisease.id).where(PlantDisease.code == item["code"]))
        if not exists:
            db.add(PlantDisease(**item))
            diseases_added += 1

    deficiencies_added = 0
    for item in NUTRIENT_DEFICIENCIES:
        exists = db.scalar(select(NutrientDeficiency.id).where(NutrientDeficiency.code == item["code"]))
        if not exists:
            db.add(NutrientDeficiency(**item))
            deficiencies_added += 1

    db.commit()
    return {"diseases_added": diseases_added, "deficiencies_added": deficiencies_added}


if __name__ == "__main__":
    from app.database.connection import SessionLocal

    with SessionLocal() as session:
        print("Seeded Crop Doctor conditions:", seed_crop_doctor_reference_data(session))
