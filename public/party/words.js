// The words. Each group is one category: the faker is told the category, never the word.
export const PACKS = {
  everyday: ['Everyday', {
    'Food': ['Pizza', 'Burger', 'Ice cream', 'Banana', 'Fried egg', 'Watermelon', 'Noodles', 'Cake', 'Popcorn', 'Pineapple', 'Sandwich', 'Carrot'],
    'Animals': ['Elephant', 'Giraffe', 'Octopus', 'Snail', 'Penguin', 'Crocodile', 'Rabbit', 'Camel', 'Butterfly', 'Shark', 'Owl', 'Monkey'],
    'At home': ['Fan', 'Sofa', 'Mirror', 'Toothbrush', 'Fridge', 'Umbrella', 'Clock', 'Pressure cooker', 'Lamp', 'Bucket', 'Television', 'Ladder'],
    'Places': ['Beach', 'Airport', 'Hospital', 'Desert', 'Zoo', 'Cinema', 'Lighthouse', 'Volcano', 'Bridge', 'Temple', 'Island', 'School'],
    'Things that move': ['Bicycle', 'Rocket', 'Helicopter', 'Train', 'Boat', 'Skateboard', 'Tractor', 'Hot air balloon', 'Submarine', 'Ambulance', 'Swing', 'Lift'],
  }],
  desi: ['Desi', {
    'Khaana': ['Samosa', 'Jalebi', 'Golgappa', 'Vada pav', 'Dosa', 'Biryani', 'Laddoo', 'Cutting chai', 'Kulfi', 'Paratha', 'Idli', 'Mango'],
    'Shaadi': ['Mehndi', 'Ghodi', 'Varmala', 'Dhol', 'Mandap', 'Lehenga', 'Pagdi', 'Doli', 'Baraat', 'Band baja', 'Jhumka', 'Buffet line'],
    'Cricket': ['Sixer', 'Bat', 'Umpire', 'Stumps', 'Helmet', 'World Cup', 'Run out', 'Stadium', 'Catch', 'Gloves', 'Scoreboard', 'Gully cricket'],
    'Sadak': ['Auto rickshaw', 'Cow on the road', 'Traffic jam', 'Scooter', 'Paan shop', 'Pothole', 'Street dog', 'Local train', 'Traffic police', 'Cycle', 'Thela', 'Bus'],
    'Filmy': ['Train dance', 'Rain song', 'Villain', 'Hero entry', 'Naagin', 'Twin brothers', 'Bike stunt', 'Sunglasses', 'Mountain song', 'Dhishoom fight', 'Interval popcorn', 'Red carpet'],
  }],
};
export const groups = (pack) => (pack === 'mix' ? Object.values(PACKS) : [PACKS[pack] || PACKS.everyday]).flatMap(([, g]) => Object.entries(g));
