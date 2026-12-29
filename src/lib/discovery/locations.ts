export interface VillageLocation {
  name: string;
  latitude: number;
  longitude: number;
}

export interface TalukLocation {
  name: string;
  latitude: number;
  longitude: number;
  villages: readonly VillageLocation[];
}

export interface DistrictLocation {
  name: string;
  latitude: number;
  longitude: number;
  taluks: readonly TalukLocation[];
}

export interface StateLocation {
  name: string;
  latitude: number;
  longitude: number;
  districts: readonly DistrictLocation[];
}

/**
 * Verified regional reference coordinates across Karnataka & neighboring agricultural belts
 * enabling State -> District -> Taluk -> Village center selection without external geocoding keys.
 */
export const INDIA_AGRO_LOCATIONS: readonly StateLocation[] = [
  {
    name: "Karnataka",
    latitude: 12.9716,
    longitude: 77.5946,
    districts: [
      {
        name: "Mandya",
        latitude: 12.5218,
        longitude: 76.8951,
        taluks: [
          {
            name: "Mandya",
            latitude: 12.5218,
            longitude: 76.8951,
            villages: [
              { name: "Mandya Town", latitude: 12.5218, longitude: 76.8951 },
              { name: "Shivalli", latitude: 12.5892, longitude: 76.8674 },
              { name: "Keragodu", latitude: 12.6167, longitude: 76.9325 },
              { name: "Dudda", latitude: 12.6428, longitude: 76.8461 },
            ],
          },
          {
            name: "Maddur",
            latitude: 12.5844,
            longitude: 77.0445,
            villages: [
              { name: "Maddur Town", latitude: 12.5844, longitude: 77.0445 },
              { name: "Besagarahalli", latitude: 12.6656, longitude: 77.0038 },
              { name: "Koppa", latitude: 12.7124, longitude: 76.9821 },
            ],
          },
          {
            name: "Pandavapura",
            latitude: 12.4956,
            longitude: 76.6695,
            villages: [
              { name: "Pandavapura", latitude: 12.4956, longitude: 76.6695 },
              { name: "Melukote", latitude: 12.6606, longitude: 76.6478 },
              { name: "Chinkuruli", latitude: 12.5367, longitude: 76.6092 },
            ],
          },
          {
            name: "Srirangapatna",
            latitude: 12.4212,
            longitude: 76.6933,
            villages: [
              { name: "Srirangapatna", latitude: 12.4212, longitude: 76.6933 },
              { name: "Kirangoor", latitude: 12.4352, longitude: 76.6824 },
              { name: "Arakere", latitude: 12.4191, longitude: 76.8271 },
            ],
          },
        ],
      },
      {
        name: "Mysuru",
        latitude: 12.2958,
        longitude: 76.6394,
        taluks: [
          {
            name: "Mysuru",
            latitude: 12.2958,
            longitude: 76.6394,
            villages: [
              { name: "Mysuru Rural", latitude: 12.2958, longitude: 76.6394 },
              { name: "Varuna", latitude: 12.2485, longitude: 76.7341 },
              { name: "Jayapura", latitude: 12.2016, longitude: 76.5579 },
            ],
          },
          {
            name: "Nanjangud",
            latitude: 12.1199,
            longitude: 76.6801,
            villages: [
              { name: "Nanjangud", latitude: 12.1199, longitude: 76.6801 },
              { name: "Hullahalli", latitude: 12.0942, longitude: 76.5653 },
              { name: "Kalale", latitude: 12.0549, longitude: 76.6524 },
            ],
          },
          {
            name: "Hunsur",
            latitude: 12.3065,
            longitude: 76.2869,
            villages: [
              { name: "Hunsur", latitude: 12.3065, longitude: 76.2869 },
              { name: "Bilikere", latitude: 12.3372, longitude: 76.4337 },
            ],
          },
        ],
      },
      {
        name: "Belagavi",
        latitude: 15.8497,
        longitude: 74.4977,
        taluks: [
          {
            name: "Belagavi",
            latitude: 15.8497,
            longitude: 74.4977,
            villages: [
              { name: "Belagavi Rural", latitude: 15.8497, longitude: 74.4977 },
              { name: "Kakati", latitude: 15.9218, longitude: 74.5137 },
              { name: "Sambra", latitude: 15.8622, longitude: 74.6143 },
            ],
          },
          {
            name: "Gokak",
            latitude: 16.1691,
            longitude: 74.8239,
            villages: [
              { name: "Gokak", latitude: 16.1691, longitude: 74.8239 },
              { name: "Mudalagi", latitude: 16.3408, longitude: 74.9508 },
              { name: "Konnur", latitude: 16.2007, longitude: 74.7568 },
            ],
          },
          {
            name: "Bailhongal",
            latitude: 15.8141,
            longitude: 74.8617,
            villages: [
              { name: "Bailhongal", latitude: 15.8141, longitude: 74.8617 },
              { name: "Kittur", latitude: 15.6033, longitude: 74.7876 },
            ],
          },
        ],
      },
      {
        name: "Hassan",
        latitude: 13.0072,
        longitude: 76.0962,
        taluks: [
          {
            name: "Hassan",
            latitude: 13.0072,
            longitude: 76.0962,
            villages: [
              { name: "Hassan", latitude: 13.0072, longitude: 76.0962 },
              { name: "Shantigrama", latitude: 12.9765, longitude: 76.2248 },
            ],
          },
          {
            name: "Channarayapatna",
            latitude: 12.9056,
            longitude: 76.3887,
            villages: [
              { name: "Channarayapatna", latitude: 12.9056, longitude: 76.3887 },
              { name: "Shravanabelagola", latitude: 12.8576, longitude: 76.4876 },
            ],
          },
        ],
      },
      {
        name: "Tumakuru",
        latitude: 13.3392,
        longitude: 77.114,
        taluks: [
          {
            name: "Tumakuru",
            latitude: 13.3392,
            longitude: 77.114,
            villages: [
              { name: "Tumakuru", latitude: 13.3392, longitude: 77.114 },
              { name: "Kyathasandra", latitude: 13.3106, longitude: 77.1528 },
            ],
          },
          {
            name: "Tiptur",
            latitude: 13.2569,
            longitude: 76.4774,
            villages: [
              { name: "Tiptur", latitude: 13.2569, longitude: 76.4774 },
              { name: "Nonavinakere", latitude: 13.1558, longitude: 76.4534 },
            ],
          },
        ],
      },
      {
        name: "Davanagere",
        latitude: 14.4644,
        longitude: 75.9218,
        taluks: [
          {
            name: "Davanagere",
            latitude: 14.4644,
            longitude: 75.9218,
            villages: [
              { name: "Davanagere", latitude: 14.4644, longitude: 75.9218 },
              { name: "Mayakonda", latitude: 14.2816, longitude: 76.0825 },
            ],
          },
          {
            name: "Harihara",
            latitude: 14.5131,
            longitude: 75.8058,
            villages: [
              { name: "Harihara", latitude: 14.5131, longitude: 75.8058 },
              { name: "Malebennur", latitude: 14.3511, longitude: 75.7367 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Maharashtra",
    latitude: 18.5204,
    longitude: 73.8567,
    districts: [
      {
        name: "Kolhapur",
        latitude: 16.705,
        longitude: 74.2433,
        taluks: [
          {
            name: "Karveer",
            latitude: 16.705,
            longitude: 74.2433,
            villages: [
              { name: "Kolhapur", latitude: 16.705, longitude: 74.2433 },
              { name: "Kagal", latitude: 16.5784, longitude: 74.3125 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Tamil Nadu",
    latitude: 11.1271,
    longitude: 78.6569,
    districts: [
      {
        name: "Erode",
        latitude: 11.341,
        longitude: 77.7172,
        taluks: [
          {
            name: "Gobichettipalayam",
            latitude: 11.4547,
            longitude: 77.4422,
            villages: [
              { name: "Gobichettipalayam", latitude: 11.4547, longitude: 77.4422 },
              { name: "Sathyamangalam", latitude: 11.5051, longitude: 77.2371 },
            ],
          },
        ],
      },
    ],
  },
];

export function getStates(): readonly StateLocation[] {
  return INDIA_AGRO_LOCATIONS;
}

export function getDistrictsByState(stateName: string): readonly DistrictLocation[] {
  const found = INDIA_AGRO_LOCATIONS.find(
    (s) => s.name.toLowerCase() === stateName.trim().toLowerCase()
  );
  return found?.districts ?? [];
}

export function getTaluksByDistrict(
  stateName: string,
  districtName: string
): readonly TalukLocation[] {
  const districts = getDistrictsByState(stateName);
  const found = districts.find(
    (d) => d.name.toLowerCase() === districtName.trim().toLowerCase()
  );
  return found?.taluks ?? [];
}

export function getVillagesByTaluk(
  stateName: string,
  districtName: string,
  talukName: string
): readonly VillageLocation[] {
  const taluks = getTaluksByDistrict(stateName, districtName);
  const found = taluks.find(
    (t) => t.name.toLowerCase() === talukName.trim().toLowerCase()
  );
  return found?.villages ?? [];
}

export interface ResolvedLocationSelection {
  label: string;
  latitude: number;
  longitude: number;
}

export function resolveLocationSelectionCoordinates({
  state,
  district,
  taluk,
  village,
}: {
  state?: string;
  district?: string;
  taluk?: string;
  village?: string;
}): ResolvedLocationSelection | null {
  if (!state) return null;
  const stateObj = INDIA_AGRO_LOCATIONS.find(
    (s) => s.name.toLowerCase() === state.trim().toLowerCase()
  );
  if (!stateObj) return null;

  if (district) {
    const distObj = stateObj.districts.find(
      (d) => d.name.toLowerCase() === district.trim().toLowerCase()
    );
    if (distObj) {
      if (taluk) {
        const talukObj = distObj.taluks.find(
          (t) => t.name.toLowerCase() === taluk.trim().toLowerCase()
        );
        if (talukObj) {
          if (village) {
            const villageObj = talukObj.villages.find(
              (v) => v.name.toLowerCase() === village.trim().toLowerCase()
            );
            if (villageObj) {
              return {
                label: `${villageObj.name}, ${talukObj.name}, ${distObj.name}, ${stateObj.name}`,
                latitude: villageObj.latitude,
                longitude: villageObj.longitude,
              };
            }
          }
          return {
            label: `${talukObj.name}, ${distObj.name}, ${stateObj.name}`,
            latitude: talukObj.latitude,
            longitude: talukObj.longitude,
          };
        }
      }
      return {
        label: `${distObj.name}, ${stateObj.name}`,
        latitude: distObj.latitude,
        longitude: distObj.longitude,
      };
    }
  }

  return {
    label: stateObj.name,
    latitude: stateObj.latitude,
    longitude: stateObj.longitude,
  };
}
