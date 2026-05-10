const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const db = new Database(path.join(__dirname, 'traveloop.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    password_hash TEXT,
    photo_url TEXT,
    language TEXT DEFAULT 'en',
    is_admin INTEGER DEFAULT 0,
    created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS trips (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    name TEXT,
    description TEXT,
    start_date TEXT,
    end_date TEXT,
    cover_photo TEXT,
    is_public INTEGER DEFAULT 0,
    share_token TEXT UNIQUE,
    created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS stops (
    id TEXT PRIMARY KEY,
    trip_id TEXT,
    city_id TEXT,
    order_index INTEGER,
    start_date TEXT,
    end_date TEXT
  );
  CREATE TABLE IF NOT EXISTS cities (
    id TEXT PRIMARY KEY,
    name TEXT,
    country TEXT,
    region TEXT,
    cost_index INTEGER,
    popularity INTEGER,
    lat REAL,
    lng REAL
  );
  CREATE TABLE IF NOT EXISTS activities (
    id TEXT PRIMARY KEY,
    city_id TEXT,
    name TEXT,
    type TEXT,
    description TEXT,
    cost REAL,
    duration_hours REAL,
    image_url TEXT
  );
  CREATE TABLE IF NOT EXISTS stop_activities (
    id TEXT PRIMARY KEY,
    stop_id TEXT,
    activity_id TEXT,
    scheduled_time TEXT,
    notes TEXT
  );
  CREATE TABLE IF NOT EXISTS checklist_items (
    id TEXT PRIMARY KEY,
    trip_id TEXT,
    name TEXT,
    category TEXT,
    is_checked INTEGER DEFAULT 0,
    created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS trip_notes (
    id TEXT PRIMARY KEY,
    trip_id TEXT,
    stop_id TEXT,
    content TEXT,
    created_at TEXT,
    updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,
    trip_id TEXT UNIQUE,
    transport_budget REAL DEFAULT 0,
    stay_budget REAL DEFAULT 0,
    activities_budget REAL DEFAULT 0,
    meals_budget REAL DEFAULT 0
  );
`);

// Seed cities if empty
const cityCount = db.prepare('SELECT COUNT(*) as c FROM cities').get();
if (cityCount.c === 0) {
  const insertCity = db.prepare('INSERT INTO cities (id, name, country, region, cost_index, popularity, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const insertActivity = db.prepare('INSERT INTO activities (id, city_id, name, type, description, cost, duration_hours, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');

  const cities = [
    { name: 'Paris', country: 'France', region: 'Europe', cost_index: 8, popularity: 10, lat: 48.8566, lng: 2.3522 },
    { name: 'Tokyo', country: 'Japan', region: 'Asia', cost_index: 7, popularity: 10, lat: 35.6762, lng: 139.6503 },
    { name: 'New York', country: 'USA', region: 'North America', cost_index: 9, popularity: 10, lat: 40.7128, lng: -74.0060 },
    { name: 'London', country: 'UK', region: 'Europe', cost_index: 9, popularity: 9, lat: 51.5074, lng: -0.1278 },
    { name: 'Rome', country: 'Italy', region: 'Europe', cost_index: 7, popularity: 9, lat: 41.9028, lng: 12.4964 },
    { name: 'Barcelona', country: 'Spain', region: 'Europe', cost_index: 6, popularity: 9, lat: 41.3851, lng: 2.1734 },
    { name: 'Amsterdam', country: 'Netherlands', region: 'Europe', cost_index: 8, popularity: 8, lat: 52.3676, lng: 4.9041 },
    { name: 'Bali', country: 'Indonesia', region: 'Asia', cost_index: 3, popularity: 9, lat: -8.3405, lng: 115.0920 },
    { name: 'Sydney', country: 'Australia', region: 'Oceania', cost_index: 8, popularity: 8, lat: -33.8688, lng: 151.2093 },
    { name: 'Bangkok', country: 'Thailand', region: 'Asia', cost_index: 3, popularity: 8, lat: 13.7563, lng: 100.5018 },
    { name: 'Dubai', country: 'UAE', region: 'Middle East', cost_index: 8, popularity: 8, lat: 25.2048, lng: 55.2708 },
    { name: 'Istanbul', country: 'Turkey', region: 'Europe/Asia', cost_index: 5, popularity: 8, lat: 41.0082, lng: 28.9784 },
    { name: 'Prague', country: 'Czech Republic', region: 'Europe', cost_index: 5, popularity: 8, lat: 50.0755, lng: 14.4378 },
    { name: 'Vienna', country: 'Austria', region: 'Europe', cost_index: 7, popularity: 8, lat: 48.2082, lng: 16.3738 },
    { name: 'Lisbon', country: 'Portugal', region: 'Europe', cost_index: 5, popularity: 8, lat: 38.7223, lng: -9.1393 },
    { name: 'Singapore', country: 'Singapore', region: 'Asia', cost_index: 8, popularity: 8, lat: 1.3521, lng: 103.8198 },
    { name: 'Seoul', country: 'South Korea', region: 'Asia', cost_index: 6, popularity: 8, lat: 37.5665, lng: 126.9780 },
    { name: 'Mexico City', country: 'Mexico', region: 'North America', cost_index: 4, popularity: 7, lat: 19.4326, lng: -99.1332 },
    { name: 'Cape Town', country: 'South Africa', region: 'Africa', cost_index: 5, popularity: 7, lat: -33.9249, lng: 18.4241 },
    { name: 'Rio de Janeiro', country: 'Brazil', region: 'South America', cost_index: 5, popularity: 7, lat: -22.9068, lng: -43.1729 },
  ];

  const cityActivities = {
    'Paris': [
      { name: 'Eiffel Tower Visit', type: 'sightseeing', description: 'Visit the iconic iron lattice tower on the Champ de Mars.', cost: 25, duration_hours: 3 },
      { name: 'Louvre Museum', type: 'culture', description: 'World\'s largest art museum housing thousands of works including the Mona Lisa.', cost: 17, duration_hours: 4 },
      { name: 'Seine River Cruise', type: 'sightseeing', description: 'Scenic boat cruise along the Seine river past major landmarks.', cost: 15, duration_hours: 2 },
      { name: 'Montmartre Food Tour', type: 'food', description: 'Guided food tour through the charming Montmartre neighborhood.', cost: 45, duration_hours: 3 },
      { name: 'Champs-Élysées Shopping', type: 'shopping', description: 'Shop along the world-famous avenue lined with luxury stores.', cost: 0, duration_hours: 4 },
      { name: 'Palace of Versailles', type: 'culture', description: 'Magnificent royal palace with stunning gardens and hall of mirrors.', cost: 20, duration_hours: 6 },
      { name: 'Paris Catacombs', type: 'adventure', description: 'Explore the underground ossuary holding remains of over 6 million people.', cost: 14, duration_hours: 2 },
    ],
    'Tokyo': [
      { name: 'Shibuya Crossing Walk', type: 'sightseeing', description: 'Experience the world\'s busiest pedestrian crossing.', cost: 0, duration_hours: 1 },
      { name: 'Tsukiji Outer Market Food Tour', type: 'food', description: 'Sample fresh seafood and Japanese street food at the famous market.', cost: 30, duration_hours: 2 },
      { name: 'Senso-ji Temple Visit', type: 'culture', description: 'Tokyo\'s oldest and most significant Buddhist temple in Asakusa.', cost: 0, duration_hours: 2 },
      { name: 'teamLab Borderless', type: 'culture', description: 'Immersive digital art museum with stunning interactive installations.', cost: 32, duration_hours: 3 },
      { name: 'Mount Fuji Day Trip', type: 'adventure', description: 'Full day trip to Japan\'s iconic sacred mountain.', cost: 50, duration_hours: 10 },
      { name: 'Akihabara Shopping', type: 'shopping', description: 'Explore the electric town famous for electronics and anime goods.', cost: 0, duration_hours: 3 },
      { name: 'Tokyo Tower Visit', type: 'sightseeing', description: 'Iconic lattice tower offering panoramic views of Tokyo.', cost: 18, duration_hours: 2 },
    ],
    'New York': [
      { name: 'Statue of Liberty Tour', type: 'sightseeing', description: 'Visit the iconic symbol of freedom on Liberty Island.', cost: 23, duration_hours: 4 },
      { name: 'Central Park Walk', type: 'sightseeing', description: 'Stroll through the 843-acre urban oasis in Manhattan.', cost: 0, duration_hours: 3 },
      { name: 'MoMA Visit', type: 'culture', description: 'Explore one of the world\'s most influential modern art museums.', cost: 25, duration_hours: 3 },
      { name: 'Broadway Show', type: 'culture', description: 'Watch a world-class theatrical performance on Broadway.', cost: 120, duration_hours: 3 },
      { name: 'Brooklyn Food Tour', type: 'food', description: 'Taste diverse cuisines across Brooklyn\'s vibrant neighborhoods.', cost: 40, duration_hours: 3 },
      { name: 'Times Square Night Walk', type: 'sightseeing', description: 'Experience the dazzling lights and energy of Times Square at night.', cost: 0, duration_hours: 2 },
      { name: 'High Line Walk', type: 'sightseeing', description: 'Walk along the elevated linear park built on former rail tracks.', cost: 0, duration_hours: 2 },
    ],
    'London': [
      { name: 'Tower of London', type: 'culture', description: 'Historic castle housing the Crown Jewels and centuries of history.', cost: 30, duration_hours: 3 },
      { name: 'British Museum', type: 'culture', description: 'World-renowned museum of human history, art, and culture.', cost: 0, duration_hours: 4 },
      { name: 'Thames River Cruise', type: 'sightseeing', description: 'Scenic cruise along the Thames past iconic London landmarks.', cost: 20, duration_hours: 2 },
      { name: 'Borough Market Food Tour', type: 'food', description: 'Explore London\'s oldest and most renowned food market.', cost: 35, duration_hours: 2 },
      { name: 'Buckingham Palace Visit', type: 'sightseeing', description: 'See the official residence of the British monarch.', cost: 0, duration_hours: 2 },
      { name: 'West End Show', type: 'culture', description: 'Watch a spectacular show in London\'s vibrant theatre district.', cost: 85, duration_hours: 3 },
      { name: 'Camden Market Shopping', type: 'shopping', description: 'Browse eclectic stalls at London\'s famous alternative market.', cost: 0, duration_hours: 3 },
    ],
    'Rome': [
      { name: 'Colosseum Tour', type: 'culture', description: 'Explore the ancient amphitheatre where gladiators once fought.', cost: 16, duration_hours: 3 },
      { name: 'Vatican Museums & Sistine Chapel', type: 'culture', description: 'Marvel at one of the world\'s greatest art collections and Michelangelo\'s masterpiece.', cost: 20, duration_hours: 4 },
      { name: 'Trevi Fountain Walk', type: 'sightseeing', description: 'Visit the world\'s most famous fountain and toss a coin.', cost: 0, duration_hours: 1 },
      { name: 'Roman Food Tour', type: 'food', description: 'Taste authentic Roman cuisine through historic neighborhoods.', cost: 50, duration_hours: 3 },
      { name: 'Borghese Gallery', type: 'culture', description: 'Intimate gallery housing Bernini sculptures and Caravaggio paintings.', cost: 15, duration_hours: 2 },
      { name: 'Pantheon Visit', type: 'culture', description: 'Visit the best-preserved ancient Roman building in the world.', cost: 5, duration_hours: 1 },
      { name: 'Trastevere Night Walk', type: 'sightseeing', description: 'Wander through Rome\'s most charming medieval neighborhood at night.', cost: 0, duration_hours: 2 },
    ],
    'Barcelona': [
      { name: 'Sagrada Familia', type: 'culture', description: 'Gaudí\'s extraordinary unfinished basilica, a UNESCO World Heritage Site.', cost: 26, duration_hours: 2 },
      { name: 'Park Güell', type: 'sightseeing', description: 'Whimsical park designed by Gaudí with colorful mosaics and city views.', cost: 10, duration_hours: 2 },
      { name: 'La Boqueria Market', type: 'food', description: 'Vibrant public market with fresh produce, tapas, and local delicacies.', cost: 20, duration_hours: 2 },
      { name: 'Gothic Quarter Walk', type: 'sightseeing', description: 'Explore the historic heart of Barcelona\'s old city.', cost: 0, duration_hours: 2 },
      { name: 'Barceloneta Beach', type: 'sightseeing', description: 'Relax on Barcelona\'s most famous urban beach.', cost: 0, duration_hours: 3 },
      { name: 'Camp Nou Tour', type: 'culture', description: 'Tour the legendary home stadium of FC Barcelona.', cost: 26, duration_hours: 2 },
      { name: 'Tapas Cooking Class', type: 'food', description: 'Learn to cook authentic Catalan tapas with a local chef.', cost: 65, duration_hours: 3 },
    ],
    'Amsterdam': [
      { name: 'Anne Frank House', type: 'culture', description: 'Visit the hiding place of Anne Frank and learn her story.', cost: 16, duration_hours: 2 },
      { name: 'Canal Boat Tour', type: 'sightseeing', description: 'See Amsterdam from the water on a guided canal cruise.', cost: 18, duration_hours: 2 },
      { name: 'Rijksmuseum', type: 'culture', description: 'Netherlands\' national museum with masterpieces by Rembrandt and Vermeer.', cost: 22, duration_hours: 3 },
      { name: 'Vondelpark Bike Ride', type: 'adventure', description: 'Cycle through Amsterdam\'s most beloved city park.', cost: 12, duration_hours: 3 },
      { name: 'Dutch Food Tour', type: 'food', description: 'Taste traditional Dutch foods including stroopwafels and herring.', cost: 40, duration_hours: 2 },
      { name: 'Heineken Experience', type: 'culture', description: 'Interactive tour of the famous Heineken brewery.', cost: 21, duration_hours: 2 },
      { name: 'Albert Cuyp Market', type: 'shopping', description: 'Browse the largest outdoor market in the Netherlands.', cost: 0, duration_hours: 2 },
    ],
    'Bali': [
      { name: 'Ubud Monkey Forest', type: 'sightseeing', description: 'Natural sanctuary home to hundreds of Balinese long-tailed monkeys.', cost: 5, duration_hours: 2 },
      { name: 'Tegallalang Rice Terraces', type: 'sightseeing', description: 'Stunning UNESCO-listed terraced rice paddies near Ubud.', cost: 3, duration_hours: 2 },
      { name: 'Tanah Lot Temple', type: 'culture', description: 'Iconic sea temple perched on a rocky outcrop at sunset.', cost: 4, duration_hours: 2 },
      { name: 'Mount Batur Sunrise Trek', type: 'adventure', description: 'Hike to the summit of an active volcano for breathtaking sunrise views.', cost: 35, duration_hours: 7 },
      { name: 'Balinese Cooking Class', type: 'food', description: 'Learn to prepare traditional Balinese dishes with local ingredients.', cost: 30, duration_hours: 3 },
      { name: 'Seminyak Beach Sunset', type: 'sightseeing', description: 'Watch the famous Bali sunset from the beautiful Seminyak beach.', cost: 0, duration_hours: 2 },
      { name: 'Kecak Fire Dance', type: 'culture', description: 'Watch the hypnotic traditional Balinese fire dance performance.', cost: 10, duration_hours: 2 },
    ],
    'Sydney': [
      { name: 'Sydney Opera House Tour', type: 'culture', description: 'Guided tour of one of the 20th century\'s most famous buildings.', cost: 43, duration_hours: 2 },
      { name: 'Harbour Bridge Climb', type: 'adventure', description: 'Climb to the summit of the iconic Sydney Harbour Bridge.', cost: 174, duration_hours: 3 },
      { name: 'Bondi Beach Walk', type: 'sightseeing', description: 'Walk the famous coastal path from Bondi to Coogee Beach.', cost: 0, duration_hours: 2 },
      { name: 'Blue Mountains Day Trip', type: 'adventure', description: 'Explore dramatic sandstone cliffs and eucalyptus forests.', cost: 45, duration_hours: 8 },
      { name: 'Darling Harbour Food Tour', type: 'food', description: 'Explore Sydney\'s diverse culinary scene at Darling Harbour.', cost: 40, duration_hours: 2 },
      { name: 'Sydney Fish Market', type: 'food', description: 'Visit the largest fish market in the Southern Hemisphere.', cost: 25, duration_hours: 2 },
      { name: 'Manly Ferry Ride', type: 'sightseeing', description: 'Scenic ferry ride across Sydney Harbour to Manly beach.', cost: 8, duration_hours: 1 },
    ],
    'Bangkok': [
      { name: 'Grand Palace Visit', type: 'culture', description: 'Explore the stunning royal complex and Wat Phra Kaew temple.', cost: 15, duration_hours: 3 },
      { name: 'Wat Pho Temple', type: 'culture', description: 'See the giant reclining Buddha and learn about traditional Thai massage.', cost: 3, duration_hours: 2 },
      { name: 'Floating Market Tour', type: 'food', description: 'Experience the traditional Thai floating market with local vendors.', cost: 20, duration_hours: 4 },
      { name: 'Thai Cooking Class', type: 'food', description: 'Learn to cook authentic Thai dishes with fresh local ingredients.', cost: 35, duration_hours: 3 },
      { name: 'Chatuchak Weekend Market', type: 'shopping', description: 'One of the world\'s largest weekend markets with over 8,000 stalls.', cost: 0, duration_hours: 3 },
      { name: 'Chao Phraya River Cruise', type: 'sightseeing', description: 'Cruise along Bangkok\'s historic river past temples and old buildings.', cost: 10, duration_hours: 2 },
      { name: 'Muay Thai Show', type: 'culture', description: 'Watch Thailand\'s national sport at a traditional boxing stadium.', cost: 25, duration_hours: 2 },
    ],
    'Dubai': [
      { name: 'Burj Khalifa Visit', type: 'sightseeing', description: 'Visit the observation deck of the world\'s tallest building.', cost: 35, duration_hours: 2 },
      { name: 'Desert Safari', type: 'adventure', description: 'Dune bashing, camel riding, and traditional Bedouin dinner in the desert.', cost: 70, duration_hours: 6 },
      { name: 'Dubai Mall Shopping', type: 'shopping', description: 'Shop at one of the world\'s largest malls with 1,200+ stores.', cost: 0, duration_hours: 4 },
      { name: 'Dubai Food Tour', type: 'food', description: 'Taste Emirati cuisine and international flavors across the city.', cost: 50, duration_hours: 3 },
      { name: 'Palm Jumeirah Tour', type: 'sightseeing', description: 'Explore the iconic artificial archipelago and its luxury hotels.', cost: 20, duration_hours: 2 },
      { name: 'Dubai Creek Abra Ride', type: 'sightseeing', description: 'Traditional wooden boat ride across the historic Dubai Creek.', cost: 1, duration_hours: 1 },
      { name: 'Gold Souk Visit', type: 'shopping', description: 'Browse the dazzling traditional gold market in Old Dubai.', cost: 0, duration_hours: 2 },
    ],
    'Istanbul': [
      { name: 'Hagia Sophia Visit', type: 'culture', description: 'Explore the magnificent 6th-century Byzantine basilica turned mosque.', cost: 15, duration_hours: 2 },
      { name: 'Grand Bazaar Shopping', type: 'shopping', description: 'Navigate one of the world\'s oldest and largest covered markets.', cost: 0, duration_hours: 3 },
      { name: 'Bosphorus Cruise', type: 'sightseeing', description: 'Cruise the strait separating Europe and Asia with views of palaces.', cost: 15, duration_hours: 2 },
      { name: 'Turkish Bath Experience', type: 'adventure', description: 'Relax in a traditional hammam with steam, scrub, and massage.', cost: 40, duration_hours: 2 },
      { name: 'Topkapi Palace', type: 'culture', description: 'Explore the opulent palace that was home to Ottoman sultans.', cost: 15, duration_hours: 3 },
      { name: 'Istanbul Food Tour', type: 'food', description: 'Taste traditional Turkish street food across historic neighborhoods.', cost: 35, duration_hours: 3 },
      { name: 'Blue Mosque Visit', type: 'culture', description: 'Visit the stunning 17th-century mosque with six minarets.', cost: 0, duration_hours: 1 },
    ],
    'Prague': [
      { name: 'Prague Castle Tour', type: 'culture', description: 'Explore the largest ancient castle complex in the world.', cost: 14, duration_hours: 3 },
      { name: 'Charles Bridge Walk', type: 'sightseeing', description: 'Walk across the historic 14th-century stone bridge with baroque statues.', cost: 0, duration_hours: 1 },
      { name: 'Old Town Square', type: 'sightseeing', description: 'See the medieval astronomical clock and Gothic church.', cost: 0, duration_hours: 2 },
      { name: 'Czech Beer Tasting', type: 'food', description: 'Sample world-famous Czech beers in traditional Prague pubs.', cost: 25, duration_hours: 2 },
      { name: 'Bohemian Switzerland Day Trip', type: 'adventure', description: 'Explore dramatic sandstone formations and deep gorges.', cost: 40, duration_hours: 8 },
      { name: 'Prague Food Tour', type: 'food', description: 'Taste traditional Czech dishes including svíčková and trdelník.', cost: 35, duration_hours: 3 },
      { name: 'Jewish Quarter Visit', type: 'culture', description: 'Explore the historic Josefov quarter with six synagogues.', cost: 16, duration_hours: 2 },
    ],
    'Vienna': [
      { name: 'Schönbrunn Palace', type: 'culture', description: 'Tour the magnificent imperial palace with 1,441 rooms and beautiful gardens.', cost: 22, duration_hours: 3 },
      { name: 'Vienna Opera House Tour', type: 'culture', description: 'Guided tour of one of the world\'s most prestigious opera houses.', cost: 15, duration_hours: 1 },
      { name: 'Naschmarkt Food Tour', type: 'food', description: 'Explore Vienna\'s most popular outdoor market with 120 stalls.', cost: 30, duration_hours: 2 },
      { name: 'Belvedere Palace', type: 'culture', description: 'Visit the baroque palace housing Klimt\'s famous Kiss painting.', cost: 16, duration_hours: 2 },
      { name: 'Vienna Woods Hike', type: 'adventure', description: 'Hike through the forested hills surrounding Vienna.', cost: 0, duration_hours: 4 },
      { name: 'Viennese Coffee House Experience', type: 'food', description: 'Enjoy coffee and cake in a traditional Viennese coffee house.', cost: 15, duration_hours: 2 },
      { name: 'Kunsthistorisches Museum', type: 'culture', description: 'Explore one of the world\'s most important art history museums.', cost: 21, duration_hours: 3 },
    ],
    'Lisbon': [
      { name: 'Alfama Fado Show', type: 'culture', description: 'Experience authentic Portuguese Fado music in the historic Alfama district.', cost: 20, duration_hours: 2 },
      { name: 'Belém Tower Visit', type: 'culture', description: 'Visit the iconic 16th-century fortified tower on the Tagus River.', cost: 6, duration_hours: 1 },
      { name: 'LX Factory Market', type: 'shopping', description: 'Browse the trendy Sunday market in a converted industrial space.', cost: 0, duration_hours: 2 },
      { name: 'Sintra Day Trip', type: 'adventure', description: 'Visit fairy-tale palaces and castles in the hills near Lisbon.', cost: 35, duration_hours: 7 },
      { name: 'Lisbon Food Tour', type: 'food', description: 'Taste pastéis de nata, bacalhau, and local wines on a guided tour.', cost: 40, duration_hours: 3 },
      { name: 'Tram 28 Ride', type: 'sightseeing', description: 'Ride the historic yellow tram through Lisbon\'s hilly neighborhoods.', cost: 3, duration_hours: 1 },
      { name: 'Time Out Market Visit', type: 'food', description: 'Sample dishes from Lisbon\'s best chefs at this gourmet food hall.', cost: 25, duration_hours: 2 },
    ],
    'Singapore': [
      { name: 'Gardens by the Bay', type: 'sightseeing', description: 'Explore futuristic Supertrees and the stunning indoor cloud forest.', cost: 14, duration_hours: 3 },
      { name: 'Marina Bay Sands SkyPark', type: 'sightseeing', description: 'Visit the iconic observation deck on top of the hotel ship.', cost: 23, duration_hours: 2 },
      { name: 'Hawker Centre Food Tour', type: 'food', description: 'Eat like a local at Singapore\'s famous open-air food centres.', cost: 15, duration_hours: 2 },
      { name: 'Sentosa Island', type: 'adventure', description: 'Full day at Singapore\'s resort island with beaches and attractions.', cost: 30, duration_hours: 5 },
      { name: 'Singapore Zoo', type: 'sightseeing', description: 'Visit one of the world\'s best zoos with open-concept exhibits.', cost: 35, duration_hours: 4 },
      { name: 'Little India Walk', type: 'culture', description: 'Explore the vibrant Indian quarter with colorful temples and shops.', cost: 0, duration_hours: 2 },
      { name: 'Night Safari', type: 'adventure', description: 'Explore the world\'s first nocturnal wildlife park.', cost: 47, duration_hours: 3 },
    ],
    'Seoul': [
      { name: 'Gyeongbokgung Palace', type: 'culture', description: 'The main royal palace of the Joseon dynasty with traditional architecture.', cost: 3, duration_hours: 2 },
      { name: 'N Seoul Tower', type: 'sightseeing', description: 'Visit the iconic tower with panoramic views of Seoul.', cost: 11, duration_hours: 2 },
      { name: 'Korean BBQ Experience', type: 'food', description: 'Grill marinated meats at a traditional Korean BBQ restaurant.', cost: 25, duration_hours: 2 },
      { name: 'Bukchon Hanok Village Walk', type: 'sightseeing', description: 'Wander through a preserved neighborhood of traditional Korean houses.', cost: 0, duration_hours: 2 },
      { name: 'DMZ Tour', type: 'adventure', description: 'Visit the demilitarized zone on the border between North and South Korea.', cost: 55, duration_hours: 8 },
      { name: 'Myeongdong Shopping', type: 'shopping', description: 'Shop for K-beauty products and Korean fashion in the busiest district.', cost: 0, duration_hours: 3 },
      { name: 'Korean Cooking Class', type: 'food', description: 'Learn to make kimchi and bibimbap with a local Korean chef.', cost: 40, duration_hours: 3 },
    ],
    'Mexico City': [
      { name: 'Teotihuacan Pyramids', type: 'culture', description: 'Climb the ancient Pyramid of the Sun and Moon at the pre-Columbian city.', cost: 5, duration_hours: 6 },
      { name: 'Frida Kahlo Museum', type: 'culture', description: 'Visit the Blue House where the iconic Mexican artist lived and worked.', cost: 13, duration_hours: 2 },
      { name: 'Mexico City Food Tour', type: 'food', description: 'Taste tacos, tamales, and other Mexican street foods on a guided tour.', cost: 35, duration_hours: 3 },
      { name: 'Xochimilco Boat Tour', type: 'sightseeing', description: 'Ride on colorful trajinera boats through ancient Aztec canals.', cost: 20, duration_hours: 3 },
      { name: 'National Museum of Anthropology', type: 'culture', description: 'Explore Mexico\'s most important museum of pre-Columbian history.', cost: 5, duration_hours: 3 },
      { name: 'Lucha Libre Show', type: 'culture', description: 'Watch the spectacular Mexican wrestling show with masked fighters.', cost: 12, duration_hours: 2 },
      { name: 'Coyoacán Market Walk', type: 'shopping', description: 'Browse artisan crafts and local foods in the bohemian Coyoacán market.', cost: 0, duration_hours: 2 },
    ],
    'Cape Town': [
      { name: 'Table Mountain Cable Car', type: 'sightseeing', description: 'Ride to the top of the iconic flat-topped mountain for stunning views.', cost: 22, duration_hours: 3 },
      { name: 'Cape of Good Hope Tour', type: 'adventure', description: 'Visit the dramatic southwestern tip of the African continent.', cost: 35, duration_hours: 6 },
      { name: 'Robben Island Tour', type: 'culture', description: 'Visit the island where Nelson Mandela was imprisoned for 18 years.', cost: 20, duration_hours: 3 },
      { name: 'Victoria & Alfred Waterfront', type: 'shopping', description: 'Shop and dine at the popular waterfront development in Cape Town.', cost: 0, duration_hours: 3 },
      { name: 'Cape Town Food Tour', type: 'food', description: 'Taste Cape Malay cuisine and fresh seafood on a guided tour.', cost: 40, duration_hours: 3 },
      { name: 'Winelands Day Trip', type: 'food', description: 'Visit world-famous wine estates in Stellenbosch and Franschhoek.', cost: 55, duration_hours: 7 },
      { name: 'Boulders Beach Penguins', type: 'sightseeing', description: 'Visit the famous African penguin colony at Boulders Beach.', cost: 8, duration_hours: 2 },
    ],
    'Rio de Janeiro': [
      { name: 'Christ the Redeemer Visit', type: 'sightseeing', description: 'Visit the iconic Art Deco statue overlooking Rio from Corcovado mountain.', cost: 25, duration_hours: 3 },
      { name: 'Sugarloaf Mountain', type: 'sightseeing', description: 'Take the cable car to the summit for panoramic views of Rio.', cost: 30, duration_hours: 3 },
      { name: 'Copacabana Beach Walk', type: 'sightseeing', description: 'Stroll along the world-famous crescent-shaped beach.', cost: 0, duration_hours: 2 },
      { name: 'Santa Teresa Neighborhood Walk', type: 'culture', description: 'Explore the bohemian hilltop neighborhood with colonial architecture.', cost: 0, duration_hours: 2 },
      { name: 'Rio Food Tour', type: 'food', description: 'Taste coxinha, açaí, and other Brazilian street foods on a guided tour.', cost: 40, duration_hours: 3 },
      { name: 'Hang Gliding', type: 'adventure', description: 'Tandem hang gliding flight over Rio with stunning aerial views.', cost: 120, duration_hours: 2 },
      { name: 'Lapa Nightlife Tour', type: 'food', description: 'Experience the vibrant nightlife of the Lapa neighborhood with samba.', cost: 30, duration_hours: 3 },
    ],
  };

  const insertAll = db.transaction(() => {
    for (const city of cities) {
      const cityId = uuidv4();
      insertCity.run(cityId, city.name, city.country, city.region, city.cost_index, city.popularity, city.lat, city.lng);
      const acts = cityActivities[city.name] || [];
      for (const act of acts) {
        insertActivity.run(uuidv4(), cityId, act.name, act.type, act.description, act.cost, act.duration_hours, null);
      }
    }
  });
  insertAll();
}

// Seed admin user if not present
const adminUser = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@traveloop.com');
if (!adminUser) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (id, name, email, password_hash, is_admin, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    uuidv4(), 'Admin', 'admin@traveloop.com', hash, 1, new Date().toISOString()
  );
}

module.exports = db;
