import breakfast from '../assets/photos/breakfast.jpg';
import burger from '../assets/photos/princess-burger.jpg';
import club from '../assets/photos/club.jpg';
import sundae from '../assets/photos/sundae.jpg';

/** Dishes and wording come from the restaurant's own printed menu. See docs/BUSINESS-INFO.md. */
export const categories = [
  {
    title: 'Breakfast',
    section: 'eggs',
    text: 'Eggs with fresh-cut home fries and toast, omelettes from Greek to cheese steak, and Cinnamon Roll Cakes with vanilla icing on the side.',
    photo: breakfast,
    alt: 'Two sunny-side eggs, bacon and home fries on a diner plate, with orange juice and coffee.',
  },
  {
    title: 'Burgers and sandwiches',
    section: 'burgers',
    text: 'The Princess Burger is a double cheeseburger with special sauce. The Miner Steak Sandwich wears its fries on top.',
    photo: burger,
    alt: 'A double cheeseburger with lettuce, tomato and a pickle on a sesame bun.',
  },
  {
    title: 'Diner favorites',
    section: 'dinners',
    text: 'Clubs on toast, meat loaf, and roast turkey with homemade stuffing and house-made gravy.',
    photo: club,
    alt: 'A toasted club sandwich cut in quarters around a bowl of macaroni salad.',
  },
  {
    title: 'Milkshakes and desserts',
    section: 'shakes',
    text: 'Shakes are hand-dipped and spun in vanilla, chocolate, cherry or strawberry. The coconut cream pie is the oldest family recipe.',
    photo: sundae,
    alt: 'Caramel poured over a whipped cream sundae in a fluted glass dish.',
  },
];

export const favorites = [
  { name: 'Two Fresh Eggs', text: 'Any style, with home fries, toast and jelly' },
  { name: 'Greek Omelette', text: 'Spinach, tomatoes and feta' },
  { name: 'Cinnamon Roll Cakes', text: 'Pancakes with a side of vanilla icing' },
  { name: 'Grilled Reuben', text: 'House thousand island on grilled rye' },
  { name: 'Disco Fries', text: 'Mozzarella and beef gravy' },
  { name: 'Hot Meatloaf Sandwich', text: 'Mashed potatoes or fries, house-made gravy' },
  { name: 'Cherry Rickey', text: 'From the fountain, an old-time favorite' },
  { name: 'Coconut Cream Pie', text: 'The number one seller' },
];
