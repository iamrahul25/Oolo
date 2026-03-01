/**
 * Animal sound quiz data for "Guess the Animal Sound" game.
 * Sound files from Wikimedia Commons (public domain / free use).
 * URL format: Special:FilePath redirects to the actual file.
 */
const COMMONS_PATH = 'https://commons.wikimedia.org/wiki/Special:FilePath/'

// 50+ animal sounds from Wikimedia Commons (public domain / CC).
export const ANIMAL_SOUND_ITEMS = [
  // Original USFWS & Commons
  { name: 'Alligator', soundFile: 'Alligatorbellow1.ogg' },
  { name: 'Goldfinch', soundFile: 'Goldfinch.ogg' },
  { name: 'Elk', soundFile: 'Elkbellow.ogg' },
  { name: 'Wolf', soundFile: 'Wolf_howls.ogg' },
  { name: 'Loon', soundFile: 'Loons.ogg' },
  { name: 'Rattlesnake', soundFile: 'Rattlesnake.ogg' },
  { name: 'Pelican', soundFile: 'Baby_pelican.ogg' },
  { name: 'Woodpecker', soundFile: 'Woodpecker_tapping.ogg' },
  { name: 'Goose', soundFile: 'Geese_Honking_(loud).ogg' },
  { name: 'Indigo Bunting', soundFile: 'Indigobunting.ogg' },
  { name: 'Swan', soundFile: 'Tundra_swans.ogg' },
  { name: 'Duck', soundFile: 'Ducks_landing_in_water.ogg' },
  { name: 'Red-winged Blackbird', soundFile: 'Red-winged_Blackbird_(Agelaius_phoeniceus).ogg' },
  { name: 'Dog', soundFile: 'Barking_of_a_dog_2.ogg' },
  { name: 'Cat', soundFile: 'Meow.ogg' },
  { name: 'Shorebird', soundFile: 'Shorebirds.ogg' },
  { name: 'Heron', soundFile: 'Littleblueheronfishes.ogg' },
  { name: 'Purple Martin', soundFile: 'Purple_Martins_(Progne_subis).ogg' },
  { name: 'Stork', soundFile: 'Baby_Wood_Storks_(Mycteria_americana).ogg' },
  { name: 'Flicker', soundFile: 'Flicker_(subgenus_Colaptes)_chicks_being_fed.ogg' },
  // Farm & domestic
  { name: 'Donkey', soundFile: '157763_felix-blume_a-donkey-is-braying-in-his-enclosure-in-south-of-france.wav' },
  { name: 'Pig', soundFile: 'Pig_grunt_-_Erdie.ogg' },
  { name: 'Sheep', soundFile: 'Sheep_bleating.ogg' },
  { name: 'Goat', soundFile: 'Herd_of_goats_bleating.ogg' },
  { name: 'Horse', soundFile: 'Segregation-of-information-about-emotional-arousal-and-valence-in-horse-whinnies-srep09989-s2.oga' },
  // Wild mammals
  { name: 'Frog', soundFile: 'Frogs_croak_calling_chorus_at_night.ogg' },
  { name: 'Boar', soundFile: 'Boar.Grwls(1).ogg' },
  { name: 'Guinea Pig', soundFile: 'Guinea_Pig_Defense_Sound.ogg' },
  { name: 'Hedgehog', soundFile: 'Hedgehog_O.ogg' },
  { name: 'Bat', soundFile: 'Petit_rhinolophe.ogg' },
  { name: 'Roe Deer', soundFile: 'Male_roe_deer_growl.ogg' },
  { name: 'Moose', soundFile: 'Moose_mate.ogg' },
  { name: 'Lion', soundFile: 'Giant_Feline_Sounds.ogg' },
  { name: 'Jaguar', soundFile: 'Jaguar_saw.flac' },
  { name: 'Whale', soundFile: 'Long_finned_Pilot_Whales_orig.ogg' },
  { name: 'Dolphin', soundFile: '161691_felixblume_dolphin-screaming-underwater-in-caribbean-sea-mexico.wav' },
  { name: 'Gibbon', soundFile: 'Gibbon_Rehabilitation_Project_-_Phuket_-_20131029_-_Cris_de_singes_1.ogg' },
  { name: 'Macaque', soundFile: 'Sound-of-stump-tailed-macaque-(macaca-arctoides).ogg' },
  { name: 'Springbok', soundFile: 'Springbok_grunt_(asthma).ogg' },
  { name: 'Squirrel', soundFile: 'Indian_palm_squirrel_sound.wav' },
  // Reptiles, amphibians, small
  { name: 'Turtle', soundFile: 'Dermochelys_coriacea_001.ogg' },
  { name: 'Gecko', soundFile: 'Gekko_gecko.wav' },
  // Birds
  { name: 'Crow', soundFile: 'Black_Crow_(Corvus_capensis)_(W1CDR0000989_BD23).ogg' },
  { name: 'Owl', soundFile: 'Barred_Owl_(Strix_varia)_(W1CDR0000351_BD27).ogg' },
  { name: 'Nightjar', soundFile: 'Caprimulgus_europaeus.ogg' },
  { name: 'Parrot', soundFile: 'Psittacara_erythrogenys_-_Red_masked_Parakeet.wav' },
  { name: 'Elephant', soundFile: 'Elephant_voice_-_trumpeting.ogg' },
  { name: 'Barking Deer', soundFile: 'Barking_deer.ogg' },
  // Insects & other
  { name: 'Bee', soundFile: 'Bee_buzzing_sound_(animal_noises).opus' },
]

/** All animal names for generating wrong options (distractors). */
const ALL_NAMES = ANIMAL_SOUND_ITEMS.map((item) => item.name)

/**
 * Shuffle array (Fisher–Yates).
 */
function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Get sound URL for a sound file (handles encoding).
 */
export function getSoundUrl(soundFile) {
  if (!soundFile) return ''
  return COMMONS_PATH + encodeURIComponent(soundFile)
}

/**
 * Build one MCQ: correct answer + 3 wrong options (shuffled).
 */
export function buildSoundMCQ(item) {
  const others = ALL_NAMES.filter((n) => n !== item.name)
  const wrong = shuffle(others).slice(0, 3)
  const options = shuffle([item.name, ...wrong])
  return {
    audioUrl: getSoundUrl(item.soundFile),
    soundFile: item.soundFile,
    correctAnswer: item.name,
    options,
  }
}

/**
 * Get N random quiz items (for 5, 10, 15, 20 rounds).
 * Allows repeats if count > pool size.
 */
export function getSoundQuizSet(count) {
  const n = Math.min(Math.max(1, count), 100)
  const pool = shuffle(ANIMAL_SOUND_ITEMS)
  const items = []
  for (let i = 0; i < n; i++) {
    items.push(pool[i % pool.length])
  }
  return shuffle(items).map(buildSoundMCQ)
}

export const SOUND_QUIZ_COUNT_OPTIONS = [5, 10, 15, 20]
