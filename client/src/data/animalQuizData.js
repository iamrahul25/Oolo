/**
 * Animal quiz data for "Identify the Picture" MCQ game.
 * Names and images from Fact Animal (https://factanimal.com/weird-animals/)
 * and BuzzFeed obscure animal quiz (https://www.buzzfeed.com/jeremyhayes/obscure-animal-trivia-quiz).
 */
export const ANIMAL_QUIZ_ITEMS = [
  { name: 'Axolotl', imageUrl: 'https://factanimal.com/wp-content/uploads/2018/11/axolotl-fact.jpg' },
  { name: 'Platypus', imageUrl: 'https://factanimal.com/wp-content/uploads/2021/01/platypus-swimming.jpg' },
  { name: 'Narwhal', imageUrl: 'https://factanimal.com/wp-content/uploads/2018/08/narwhal-facts.jpg' },
  { name: 'Blobfish', imageUrl: 'https://factanimal.com/wp-content/uploads/2019/01/blobfish-facts.jpg' },
  { name: 'Capybara', imageUrl: 'https://factanimal.com/wp-content/uploads/2021/01/capybara-facts.jpg' },
  { name: 'Pangolin', imageUrl: 'https://factanimal.com/wp-content/uploads/2018/08/pangolin-facts.jpg' },
  { name: 'Shoebill', imageUrl: 'https://factanimal.com/wp-content/uploads/2018/08/shoebill-facts.jpg' },
  { name: 'Okapi', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/04/okapi-standing.jpg' },
  { name: 'Quokka', imageUrl: 'https://factanimal.com/wp-content/uploads/2021/12/quokka-selfie.jpg' },
  { name: 'Naked Mole-Rat', imageUrl: 'https://factanimal.com/wp-content/uploads/2018/09/naked-mole-rat-facts.jpg' },
  { name: 'Aye-Aye', imageUrl: 'https://factanimal.com/wp-content/uploads/2018/09/aye-aye-facts.jpg' },
  { name: 'Maned Wolf', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/05/maned-wolf-facts.jpg' },
  { name: 'Star-Nosed Mole', imageUrl: 'https://factanimal.com/wp-content/uploads/2018/12/star-nosed-mole-facts.jpg' },
  { name: 'Tarsier', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/03/tarsier-facts.jpg' },
  { name: 'Red-Lipped Batfish', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/03/red-lipped-batfish.jpg' },
  { name: 'Proboscis Monkey', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/01/proboscis-monkey-group.jpg' },
  { name: 'Goblin Shark', imageUrl: 'https://factanimal.com/wp-content/uploads/2018/09/goblin-shark-facts-gif.gif' },
  { name: 'Mantis Shrimp', imageUrl: 'https://factanimal.com/wp-content/uploads/2019/01/mantis-shrimp.jpg' },
  { name: 'Dumbo Octopus', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/05/dumbo-octopus-orange.jpg' },
  { name: 'Pink Fairy Armadillo', imageUrl: 'https://factanimal.com/wp-content/uploads/2019/04/pink-fairy-armadillo-facts.jpg' },
  { name: 'Fossa', imageUrl: 'https://factanimal.com/wp-content/uploads/2019/07/the-fossa.jpg' },
  { name: 'Kinkajou', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/02/kinkajou-tail.jpg' },
  { name: 'Echidna', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/01/echidna-facts.jpg' },
  { name: 'Tapir', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/06/tapir-facts.jpg' },
  { name: 'Gharial', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/04/gharial-teeth.jpg' },
  { name: 'Markhor', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/06/markhor-horns.jpg' },
  { name: 'Jerboa', imageUrl: 'https://factanimal.com/wp-content/uploads/2021/03/jerboa-jumping.jpg' },
  { name: 'Potoo', imageUrl: 'https://factanimal.com/wp-content/uploads/2020/12/potoo-facts.jpg' },
  { name: 'Yeti Crab', imageUrl: 'https://factanimal.com/wp-content/uploads/2019/04/yeti-crab-facts.jpg' },
  { name: 'Dugong', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/05/dugong-water.jpg' },
  { name: 'Bat-Eared Fox', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/05/bat-eared-fox-massive-ears.jpg' },
  { name: 'Colugo', imageUrl: 'https://factanimal.com/wp-content/uploads/2021/04/colugo-facts.jpg' },
  { name: 'Thorny Devil', imageUrl: 'https://factanimal.com/wp-content/uploads/2019/04/thorny-devil-facts.jpg' },
  { name: 'Blue-Tongued Skink', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/07/blue-tongued-skink-grass.jpg' },
  { name: 'Honduran White Bat', imageUrl: 'https://factanimal.com/wp-content/uploads/2019/04/honduran-white-bat-facts.jpg' },
  { name: 'Kakapo', imageUrl: 'https://factanimal.com/wp-content/uploads/2019/04/kakapo-facts.jpg' },
  { name: 'Gerenuk', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/01/gerenuk-facts.jpg' },
  { name: 'Mata Mata', imageUrl: 'https://factanimal.com/wp-content/uploads/2022/07/mata-mata.jpg' },
  { name: 'Saiga Antelope', imageUrl: 'https://factanimal.com/wp-content/uploads/2019/04/saiga-antelope-facts.jpg' },
  { name: 'Secretarybird', imageUrl: 'https://factanimal.com/wp-content/uploads/2021/03/secretarybird-flying.jpg' },
]

/** All animal names for generating wrong options (distractors). */
const ALL_NAMES = ANIMAL_QUIZ_ITEMS.map((item) => item.name)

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
 * Build one MCQ: correct answer + 3 wrong options (shuffled).
 */
export function buildMCQ(item) {
  const others = ALL_NAMES.filter((n) => n !== item.name)
  const wrong = shuffle(others).slice(0, 3)
  const options = shuffle([item.name, ...wrong])
  return {
    imageUrl: item.imageUrl,
    correctAnswer: item.name,
    options,
  }
}

/**
 * Get N random quiz items (for 10, 20, 30, 40 rounds).
 */
export function getQuizSet(count) {
  const n = Math.min(Math.max(1, count), ANIMAL_QUIZ_ITEMS.length)
  return shuffle(ANIMAL_QUIZ_ITEMS).slice(0, n).map(buildMCQ)
}

export const QUIZ_COUNT_OPTIONS = [10, 20, 30, 40]
