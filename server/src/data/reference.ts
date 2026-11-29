/**
 * Geographic reference data (Algeria). PARTIAL demo list — the full official
 * wilaya/commune registry must be loaded and verified before production use.
 * Marked as demo reference data per spec §6.
 */
export interface Wilaya {
  code: string;
  name_fr: string;
  name_ar: string;
}

export const WILAYAS: Wilaya[] = [
  { code: '16', name_fr: 'Alger', name_ar: 'الجزائر' },
  { code: '42', name_fr: 'Tipaza', name_ar: 'تيبازة' },
  { code: '09', name_fr: 'Blida', name_ar: 'البليدة' },
  { code: '26', name_fr: 'Médéa', name_ar: 'المدية' },
  { code: '35', name_fr: 'Boumerdès', name_ar: 'بومرداس' },
  { code: '44', name_fr: 'Aïn Defla', name_ar: 'عين الدفلى' },
  { code: '27', name_fr: 'Mostaganem', name_ar: 'مستغانم' },
  { code: '07', name_fr: 'Biskra', name_ar: 'بسكرة' },
  { code: '39', name_fr: 'El Oued', name_ar: 'الوادي' },
  { code: '31', name_fr: 'Oran', name_ar: 'وهران' },
  { code: '25', name_fr: 'Constantine', name_ar: 'قسنطينة' },
  { code: '19', name_fr: 'Sétif', name_ar: 'سطيف' },
  { code: '48', name_fr: 'Relizane', name_ar: 'غليزان' },
  { code: '17', name_fr: 'Djelfa', name_ar: 'الجلفة' },
];

/** A few communes per demo wilaya (illustrative, not exhaustive). */
export const COMMUNES: Record<string, string[]> = {
  Alger: ['Birtouta', 'Rouiba', 'Zéralda', 'Draria'],
  Tipaza: ['Hadjout', 'Cherchell', 'Koléa', 'Bou Ismaïl'],
  Blida: ['Mouzaïa', 'Boufarik', 'El Affroun', 'Oued El Alleug'],
  Médéa: ['Berrouaghia', 'Ksar El Boukhari', 'Tablat'],
  Boumerdès: ['Dellys', 'Bordj Menaïel', 'Naciria'],
  'Aïn Defla': ['Khemis Miliana', 'Miliana', 'El Attaf'],
  Mostaganem: ['Hassi Mamèche', 'Aïn Tédelès', 'Sidi Ali'],
  Biskra: ['Tolga', 'Sidi Okba', 'Ouled Djellal'],
  'El Oued': ['Guemar', 'Robbah', 'Debila'],
};
