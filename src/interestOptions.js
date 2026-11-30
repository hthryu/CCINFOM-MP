
// Allowed values for each interest field. Used to validate sign up and every
// interests update (user and admin).
export const INTEREST_OPTIONS = {
  orientation: ['Straight', 'Homosexual', 'Bisexual', 'Pansexual', 'Queer', 'Asexual'],
  prefSchool: [
    'DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA',
    'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS',
  ],
  sport: [
    'Pickleball', 'Basketball', 'Volleyball', 'Badminton', 'Table Tennis', 'Swimming',
    'Tennis', 'Golf', 'Martial Arts', 'Dance', 'Others',
  ],
  hobby: [
    'Gaming', 'Cooking', 'Reading', 'Drawing', 'Watching', 'Music',
    'Partying', 'Photography', 'Eating', 'Travelling', 'Shopping', 'Others',
  ],
  family: ['No Children', 'Want Children', 'Undecided', 'Fur Parent'],
  goal: ['Long-term', 'Casual', 'Any'],
};