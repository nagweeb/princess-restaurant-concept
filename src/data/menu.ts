/**
 * The menu, from the printed menu the restaurant posted on December 5, 2025.
 * Prices are left out until the owner confirms them. To show one, add `price: '9.50'` to an item.
 */
import type { ImageMetadata } from 'astro';
import burger from '../assets/photos/burger.jpg';
import omelette from '../assets/photos/omelette.jpg';
import pancakes from '../assets/photos/pancakes.jpg';
import pie from '../assets/photos/meringue-pie.jpg';
import platter from '../assets/photos/chicken-platter.jpg';
import sub from '../assets/photos/meatball-sub.jpg';

export interface MenuItem {
  name: string;
  text?: string;
  price?: string;
}

export interface MenuGroup {
  title?: string;
  note?: string;
  items: MenuItem[];
}

export interface MenuSection {
  id: string;
  title: string;
  /** Shorter name for the category links. */
  short?: string;
  note?: string;
  photo?: { src: ImageMetadata; alt: string };
  groups: MenuGroup[];
}

export const menu: MenuSection[] = [
  {
    id: 'eggs',
    title: 'Eggs and omelettes',
    short: 'Eggs',
    note: 'Served with home fries, toast, butter and jelly.',
    photo: { src: omelette, alt: 'An omelette with home fries and bacon beside a glass of orange juice, in a booth with a tabletop jukebox.' },
    groups: [
      {
        items: [
          { name: 'Two Fresh Eggs', text: 'Any style. Add bacon, ham or sausage' },
          { name: 'Cheese Omelette', text: 'American, cheddar, Swiss or provolone' },
          { name: 'Bacon, Ham or Sausage Omelette', text: 'With cheese' },
          { name: 'Cheese Steak Omelette', text: 'Steak, peppers, onions and cheese' },
          { name: 'Western Omelette', text: 'Ham, peppers and onions. Add cheese' },
          { name: 'Greek Omelette', text: 'Spinach, tomatoes and feta' },
          { name: 'Veggie Omelette', text: 'Fried onions, peppers, tomatoes and spinach. Add cheese' },
          { name: 'Meat Lovers Omelette', text: 'Three eggs, bacon, ham and sausage. Add cheese' },
          { name: 'Breakfast Sandwich', text: 'Bacon, ham or sausage with egg and cheese' },
        ],
      },
      {
        title: 'Steak and eggs',
        items: [
          { name: 'Grilled Ham Steak and Eggs', text: '8 oz' },
          { name: 'New York Strip and Eggs', text: '10 oz' },
        ],
      },
    ],
  },
  {
    id: 'pancakes',
    title: 'Pancakes, French toast and waffles',
    short: 'Pancakes',
    photo: { src: pancakes, alt: 'Syrup poured over a stack of pancakes with a glass of orange juice behind it.' },
    groups: [
      {
        items: [
          { name: 'Plain Jane Pancakes', text: 'Two' },
          { name: 'Cinnamon Roll Cakes', text: 'Vanilla icing on the side' },
          { name: 'Chocolate Chip Cakes' },
          { name: 'Blueberry Cakes' },
          { name: 'Classic French Toast', text: 'Three slices' },
          { name: 'Blueberry French Toast' },
          { name: 'Belgian Waffles' },
          { name: 'Oatmeal' },
        ],
      },
      {
        title: 'Combos',
        note: 'With a small juice and hot tea or coffee.',
        items: [{ name: 'Good Morning' }, { name: 'Sweet Morning' }, { name: 'Best of Both' }, { name: 'Kids Combo' }],
      },
      {
        title: 'Breakfast sides',
        items: [
          { name: 'Fresh-Cut Home Fries' },
          { name: 'Loaded Home Fries', text: 'Peppers, onions and cheese' },
          { name: 'Cheddar and Bacon Home Fries' },
          { name: 'Bacon, Ham or Sausage' },
          { name: 'One Pancake, Waffle, Egg or Slice of French Toast' },
          { name: 'Toast, English Muffin or Bagel' },
        ],
      },
    ],
  },
  {
    id: 'soups-salads',
    title: 'Soups and salads',
    short: 'Soups & Salads',
    groups: [
      {
        items: [
          { name: 'Homemade Soup', text: 'Chicken noodle, chicken rice or vegetable beef' },
          { name: 'Homemade Chili' },
          { name: 'House Salad' },
          { name: 'Greek Salad' },
          { name: 'Signature Salad', text: 'Crispy chicken in homemade sweet and spicy sauce' },
          { name: 'Chef Salad', text: 'Ham, turkey, cheese and pickled egg' },
          { name: 'Crispy Chicken Salad' },
          { name: 'Cheese Steak Salad' },
          { name: 'Stuffed Tomato' },
          { name: 'Grilled Veggie Stuffed Baked Potato Salad' },
        ],
      },
    ],
  },
  {
    id: 'burgers',
    title: 'Burgers',
    photo: { src: burger, alt: 'A hamburger with lettuce, tomato and onion on a diner plate at the counter.' },
    groups: [
      {
        items: [
          { name: 'Princess Burger', text: 'Double cheeseburger, special sauce, lettuce, tomato and mayo' },
          { name: 'Classic Burger' },
          { name: 'Cheeseburger' },
          { name: 'Bacon Cheeseburger' },
          { name: 'Steak Burger', text: '6 oz on brioche, with fries' },
          { name: 'The Cure', text: 'Cheese, bacon, over-medium egg, onion rings and buffalo sauce, with fries' },
          { name: 'Savage Burger', text: 'Two 6 oz burgers, onion rings and homemade buffalo sauce' },
          { name: 'Mushroom Swiss Steak Burger' },
          { name: 'Pizza Steak Burger' },
          { name: 'Turkey Burger' },
          { name: 'Veggie Burger' },
        ],
      },
    ],
  },
  {
    id: 'sandwiches',
    title: 'Subs and sandwiches',
    short: 'Sandwiches',
    photo: { src: sub, alt: 'A meatball sub cut in half on a diner plate, with fries and a cola.' },
    groups: [
      {
        items: [
          { name: 'Miner Steak Sandwich', text: 'Chopped steak, American cheese, peppers and onions, topped with fries, lettuce, tomato, mayo and buffalo sauce. Homemade slaw on the side' },
          { name: 'Grilled Reuben', text: 'House thousand island on rye' },
          { name: 'Homemade Crab Cake Sandwich' },
          { name: 'Pork BBQ', text: 'Homemade sauce' },
          { name: 'Cheese Steak Sub' },
          { name: 'Meatball Sub' },
          { name: 'Chicken Parmesan Sub' },
          { name: 'Buffalo Chicken', text: 'Sub or sandwich' },
          { name: 'Toasted Ham and Cheese Sub' },
          { name: 'Chicken Bacon Ranch' },
          { name: 'Chicken Sandwich' },
        ],
      },
      {
        title: 'Clubs',
        items: [
          { name: 'Turkey and Bacon Club' },
          { name: 'Turkey and Ham Club' },
          { name: 'Ham and Swiss Club' },
          { name: 'Chicken Salad and Bacon Club' },
        ],
      },
      {
        title: 'Hot sandwiches',
        note: 'Mashed potatoes or fries, all covered in house-made gravy.',
        items: [{ name: 'Hot Turkey' }, { name: 'Hot Roast Beef' }, { name: 'Hot Meatloaf' }],
      },
      {
        title: 'Princess classics',
        items: [
          { name: 'Homemade Chicken Salad' },
          { name: 'Chicken Salad BLT' },
          { name: 'BLT' },
          { name: 'Egg Salad' },
          { name: 'Fried Fish' },
          { name: 'Western', text: 'With cheese' },
          { name: 'Grilled American Cheese', text: 'Add bacon' },
          { name: 'Hot Dog', text: 'Plain or with homemade sauce' },
        ],
      },
    ],
  },
  {
    id: 'fries',
    title: 'Fries and starters',
    short: 'Fries & Starters',
    groups: [
      {
        items: [
          { name: 'French Fries' },
          { name: 'Seasoned Fries' },
          { name: 'Fries with Gravy' },
          { name: 'Fries with Cheese Sauce' },
          { name: 'Disco Fries', text: 'Mozzarella and beef gravy' },
          { name: 'Piggy Fries', text: 'Pork BBQ and cheddar' },
          { name: 'Crab Fries' },
          { name: 'Cheddar Bacon Fries' },
          { name: 'Chili Cheese Fries' },
          { name: 'Bonus Fries', text: 'Half fries, half onion rings' },
        ],
      },
      {
        title: 'Starters',
        items: [
          { name: 'Fried Shrimp', text: '21 pieces' },
          { name: 'Chicken Tenders' },
          { name: 'Wing Dings', text: '5 or 10' },
          { name: 'Cheese Sticks' },
          { name: 'Onion Rings' },
          { name: 'Fried Pickles' },
        ],
      },
    ],
  },
  {
    id: 'dinners',
    title: 'Dinner platters',
    short: 'Dinners',
    note: 'Most come with two sides.',
    photo: { src: platter, alt: 'Grilled chicken and shrimp over herb-butter pasta with lemon on a diner plate.' },
    groups: [
      {
        items: [
          { name: 'Roast Turkey', text: 'Homemade stuffing' },
          { name: 'Meat Loaf', text: 'A customer favorite' },
          { name: 'Roast Beef' },
          { name: 'New York Strip', text: '10 oz, cut in house' },
          { name: 'Ground Beef Steak' },
          { name: 'Pork Chop' },
          { name: 'Grilled Ham Steak', text: 'With applesauce' },
          { name: 'Half Fried Chicken' },
          { name: 'Grilled Chicken' },
          { name: 'Grilled Chicken and Shrimp', text: 'Herb-butter pasta' },
          { name: 'Grilled Chicken Parmesan' },
          { name: 'Chicken Tenders' },
          { name: 'Homemade Crab Cakes', text: 'Two' },
          { name: 'Fried Haddock', text: 'House breaded' },
          { name: 'Broiled Cod' },
          { name: 'Fried Shrimp', text: '21 pieces' },
          { name: 'Stuffed Shells' },
          { name: 'Kids Meal' },
        ],
      },
      {
        title: 'Sides',
        items: [
          { name: 'Mashed Potatoes' },
          { name: 'Baked Potato' },
          { name: 'Small Fries' },
          { name: 'Herb-Butter Pasta' },
          { name: 'Macaroni Salad' },
          { name: 'Potato Salad' },
          { name: 'Cole Slaw' },
          { name: 'Green Beans' },
          { name: 'Grilled Broccoli' },
          { name: 'Pickled Beets' },
          { name: 'Cottage Cheese' },
          { name: 'Applesauce' },
        ],
      },
    ],
  },
  {
    id: 'shakes',
    title: 'From the fountain',
    short: 'Shakes',
    groups: [
      {
        items: [
          { name: 'Milkshake', text: 'Vanilla, chocolate, cherry or strawberry, hand-dipped and spun. 12 or 16 oz' },
          { name: 'Peanut Butter Milkshake' },
          { name: 'Cappuccino Milkshake' },
          { name: 'Malt' },
          { name: 'Float' },
          { name: 'Rickey', text: 'Vanilla, chocolate, cherry or strawberry. 16 oz, an old-time favorite' },
        ],
      },
    ],
  },
  {
    id: 'desserts',
    title: 'Pies and desserts',
    short: 'Desserts',
    note: 'The homemade cream and meringue pies change by the day.',
    photo: { src: pie, alt: 'A tall meringue pie with browned peaks, next to a coffee cup.' },
    groups: [
      {
        items: [
          { name: 'Coconut Cream Pie', text: 'The number one seller and the oldest family recipe' },
          { name: 'Banana Cream Pie' },
          { name: 'Chocolate Pie' },
          { name: 'Strawberry-Banana Cream Pie' },
          { name: 'Lemon Meringue Pie' },
          { name: 'Apple or Cherry Pie' },
          { name: 'Pie à la Mode' },
          { name: 'Pie Sundae' },
          { name: 'Hot Fudge Sundae' },
          { name: 'Chocolate Peanut Butter Sundae' },
          { name: 'Sundae' },
          { name: 'Ice Cream' },
          { name: 'Cheesecake' },
          { name: 'Rice Pudding' },
        ],
      },
    ],
  },
  {
    id: 'drinks',
    title: 'Drinks',
    groups: [
      {
        items: [
          { name: 'Coffee' },
          { name: 'Hot Tea' },
          { name: 'Hot Chocolate or Cappuccino' },
          { name: 'Iced Tea' },
          { name: 'Lemonade' },
          { name: 'Juice' },
          { name: '2% Milk' },
          { name: 'Fountain Soda', text: 'Coca-Cola, Diet Coke, Sprite, Mello Yello or root beer' },
        ],
      },
    ],
  },
];
