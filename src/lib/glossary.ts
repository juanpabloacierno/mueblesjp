import { tr } from './i18n';

/**
 * Glosario del oficio: cada término con una definición corta (para la ayuda junto a un campo)
 * y una explicación más larga (para la pestaña Glosario de la ayuda). Cada término tiene su
 * dibujo en components/GlossaryArt.tsx.
 */

export const GLOSSARY_KEYS = [
  'techo',
  'zocalo',
  'patas',
  'fondo',
  'maletero',
  'divisor',
  'lateral-interior',
  'hueco-piernas',
  'faldon',
  'estante-fijo-movil',
  'estante-doble',
  'montaje-puerta',
  'bisagra',
  'puerta-corrediza',
  'corredera',
  'ranura-cajon',
  'frente-cajon',
  'tope-zapatero',
  'veta',
  'kerf',
  'refilado',
  'tapacanto',
  'holgura',
  'nicho',
] as const;

export type GlossaryKey = (typeof GLOSSARY_KEYS)[number];

type Text = [es: string, en: string];

interface Source {
  term: Text;
  short: Text;
  long: Text;
}

const SOURCES: Record<GlossaryKey, Source> = {
  techo: {
    term: ['Techo entre o sobre laterales', 'Top between or on top of the sides'],
    short: [
      'Entre laterales: los costados llegan hasta arriba. Sobre laterales: el techo los tapa y queda una tapa lisa.',
      'Between sides: the side panels run all the way up. On top: the top covers them and leaves a clean flat surface.',
    ],
    long: [
      'Con el techo entre laterales, los costados llegan hasta arriba y el techo va atornillado entre ellos: es lo más común en libreros y clósets altos. Con el techo sobre laterales, el techo apoya encima y los cubre: queda una tapa lisa, ideal para muebles bajos, escritorios y cómodas, y se pueden apoyar cosas sin ver los cantos de los costados.',
      'With the top between the sides, the side panels run all the way up and the top is screwed in between: the usual choice for tall bookcases and wardrobes. With the top on the sides, it rests on them and covers their edges: a clean flat surface, ideal for low units, desks and chests of drawers.',
    ],
  },
  zocalo: {
    term: ['Zócalo', 'Plinth'],
    short: [
      'Tira de melamina abajo, que eleva el piso del mueble del suelo. Se puede retirar unos milímetros del frente.',
      'A melamine strip at the bottom that raises the unit off the floor. It can be set back a few millimeters from the front.',
    ],
    long: [
      'El zócalo es una tira de tablero que va de lateral a lateral, debajo del piso del mueble. Lo separa del suelo para que no se moje ni se golpee al limpiar, y le da rigidez a la base. Si lo retiras unos 20 a 30 mm del frente, deja lugar para los pies y se ve más limpio.',
      'The plinth is a strip of board running from side to side under the bottom panel. It keeps the unit off the floor so it does not get wet or knocked while cleaning, and stiffens the base. Set it back 20 to 30 mm from the front to leave toe space and give a cleaner look.',
    ],
  },
  patas: {
    term: ['Patas regulables', 'Adjustable legs'],
    short: [
      'Patas que se enroscan para nivelar el mueble en un piso desparejo. El alto total incluye las patas.',
      'Legs you screw in or out to level the unit on an uneven floor. The overall height includes the legs.',
    ],
    long: [
      'Las patas regulables se atornillan debajo del piso del mueble y tienen una rosca para subir o bajar unos milímetros: sirven para nivelar en pisos desparejos y dejan limpiar debajo. Como el alto total incluye las patas, la caja del mueble queda más baja. En muebles anchos conviene sumar patas en el medio para que el piso no se combe.',
      'Adjustable legs screw under the bottom panel and have a thread to raise or lower them a few millimeters: they level the unit on uneven floors and let you clean underneath. Since the overall height includes the legs, the box itself is shorter. On wide units add legs in the middle so the bottom panel does not sag.',
    ],
  },
  fondo: {
    term: ['Fondo clavado o en ranura', 'Back panel: nailed on or in a groove'],
    short: [
      'Clavado: el MDF delgado se clava atrás, sobre los cantos. En ranura: entra en una canaleta de los laterales.',
      'Nailed on: the thin MDF is nailed onto the back edges. In a groove: it slides into a channel cut in the sides.',
    ],
    long: [
      'El fondo es el tablero delgado de atrás. Además de cerrar el mueble, lo mantiene a escuadra. Clavado atrás es lo más simple: se clava o se atornilla sobre los cantos traseros cada 15 cm. En ranura queda más limpio y no se ve desde los costados, pero hay que hacer una canaleta en laterales, piso y techo con sierra o router, y meterlo antes de cerrar la caja.',
      'The back panel is the thin board at the back. Besides closing the unit, it keeps it square. Nailed on is the simplest: nail or screw it onto the back edges every 15 cm. In a groove it looks cleaner and is hidden from the sides, but you need a channel cut into the sides, bottom and top with a saw or router, and it goes in before closing the box.',
    ],
  },
  maletero: {
    term: ['Maletero', 'Top storage'],
    short: [
      'El espacio de arriba de un clóset, separado por un estante fijo de lado a lado, para guardar maletas o mantas.',
      'The top space of a wardrobe, separated by a full-width fixed shelf, for suitcases or blankets.',
    ],
    long: [
      'El maletero es el compartimento de arriba de un clóset. Lo separa un estante fijo que va de lateral a lateral y además rigidiza el mueble. Suele tener sus propias puertas, más bajas, y se usa para lo que se usa poco: maletas, mantas o ropa de otra temporada. Con 350 a 450 mm de alto libre entra una maleta mediana acostada.',
      'Top storage is the upper compartment of a wardrobe. A fixed shelf from side to side separates it and also stiffens the unit. It usually has its own shorter doors and holds what you rarely use: suitcases, blankets or off-season clothes. With 350 to 450 mm of clear height a medium suitcase fits lying down.',
    ],
  },
  divisor: {
    term: ['Divisor', 'Divider'],
    short: [
      'Tablero vertical que separa el mueble en columnas, del piso al techo.',
      'A vertical board that splits the unit into columns, from the bottom to the top.',
    ],
    long: [
      'Los divisores son tableros verticales que van del piso al techo (o al estante del maletero) y separan el mueble en columnas. Acortan la luz de los estantes, así no se comban, y sostienen al techo en el medio. Se atornillan desde abajo del piso y desde arriba del techo.',
      'Dividers are vertical boards from the bottom panel to the top (or the top storage shelf) that split the unit into columns. They shorten the shelf span so shelves do not sag, and support the top in the middle. They are screwed through the bottom panel and through the top.',
    ],
  },
  'lateral-interior': {
    term: ['Lateral interior', 'Inner side panel'],
    short: [
      'En un escritorio, el costado de la cajonera que da al hueco para las piernas. Llega hasta el suelo.',
      'On a desk, the pedestal side facing the knee space. It reaches the floor.',
    ],
    long: [
      'Cuando una columna es un hueco para las piernas, el tablero que la separa de la cajonera o del gabinete ya no puede apoyar sobre un piso: baja hasta el suelo como un lateral más. Por eso se llama lateral interior. El piso de la cajonera se atornilla a él, igual que a un lateral.',
      'When a column is a knee space, the board separating it from the pedestal or cabinet can no longer stand on a bottom panel: it goes down to the floor like another side panel, so it is called an inner side panel. The pedestal bottom is screwed to it just like to a side panel.',
    ],
  },
  'hueco-piernas': {
    term: ['Hueco para las piernas', 'Knee space'],
    short: [
      'Columna sin piso, estantes ni fondo, para sentarse frente al escritorio. Conviene que tenga 600 mm o más de ancho.',
      'A column with no bottom, shelves or back panel, so you can sit at the desk. Best at 600 mm wide or more.',
    ],
    long: [
      'En un escritorio, el hueco para las piernas es la columna que queda libre del suelo a la tapa. No lleva piso, estantes ni fondo, y los costados que lo rodean llegan hasta el suelo. Para sentarse cómodo hacen falta al menos 600 mm de ancho (mejor 700 o más) y unos 650 mm de alto libre. Atrás suele llevar un faldón que rigidiza el escritorio.',
      'On a desk, the knee space is the column left open from the floor to the top. It has no bottom, shelves or back panel, and the sides around it reach the floor. To sit comfortably it needs at least 600 mm of width (700 or more is better) and about 650 mm of clear height. A modesty panel at the back usually stiffens the desk.',
    ],
  },
  faldon: {
    term: ['Faldón', 'Modesty panel'],
    short: [
      'Tablero atrás del hueco para las piernas, debajo de la tapa. Rigidiza el escritorio y tapa los cables.',
      'A board at the back of the knee space, under the top. It stiffens the desk and hides cables.',
    ],
    long: [
      'El faldón es un tablero que va atrás, debajo de la tapa, de costado a costado del hueco para las piernas. Hace que el escritorio no se balancee y evita que la tapa se combe; además tapa los cables. Con 300 a 400 mm de alto alcanza: más bajo no rigidiza y más alto molesta a las rodillas.',
      'The modesty panel goes at the back, under the top, from side to side of the knee space. It keeps the desk from wobbling and the top from sagging, and hides cables. 300 to 400 mm high is enough: lower does not stiffen it and higher gets in the way of your knees.',
    ],
  },
  'estante-fijo-movil': {
    term: ['Estante fijo o móvil', 'Fixed or adjustable shelf'],
    short: [
      'Fijo: atornillado a los costados, rigidiza el mueble. Móvil: apoya en pernos y se cambia de altura.',
      'Fixed: screwed to the sides, it stiffens the unit. Adjustable: it rests on pins and can change height.',
    ],
    long: [
      'Un estante fijo se atornilla a los laterales o divisores: ayuda a que el mueble no se descuadre y aguanta más peso. Un estante móvil apoya sobre cuatro pernos metidos en agujeros de 5 mm; se puede subir o bajar cuando quieras y se corta 2 mm más corto para que entre sin forzar. Arriba de cajones, barras o zapateros el estante siempre va fijo.',
      'A fixed shelf is screwed to the side panels or dividers: it helps keep the unit square and holds more weight. An adjustable shelf rests on four pins in 5 mm holes; you can move it whenever you like, and it is cut 2 mm shorter so it slides in easily. Above drawers, rods or shoe racks the shelf is always fixed.',
    ],
  },
  'estante-doble': {
    term: ['Estante doble', 'Double shelf'],
    short: [
      'Dos capas de tablero pegadas y atornilladas: el estante aguanta mucha más luz sin combarse.',
      'Two layers of board glued and screwed together: the shelf spans much farther without sagging.',
    ],
    long: [
      'Un estante doble son dos tableros iguales pegados con cola y atornillados entre sí. Queda del doble de espesor y aguanta alrededor de un 50 % más de luz: con 2 × 18 mm se puede llegar a unos 1200 mm sin que se comben los libros. Es una buena solución cuando no quieres poner un divisor.',
      'A double shelf is two identical boards glued and screwed together. It ends up twice as thick and spans about 50% farther: with 2 × 18 mm you can reach around 1200 mm without books making it sag. A good solution when you do not want a divider.',
    ],
  },
  'montaje-puerta': {
    term: ['Puerta superpuesta o embutida', 'Overlay or inset door'],
    short: [
      'Superpuesta: tapa los cantos del mueble por delante. Embutida: va dentro del hueco, al ras del frente.',
      'Overlay: covers the unit edges from the front. Inset: sits inside the opening, flush with the front.',
    ],
    long: [
      'Una puerta superpuesta va por delante del mueble y tapa los cantos de los laterales: es la más fácil de ajustar y la más común. Entre dos puertas vecinas cada una tapa la mitad del divisor. Una puerta embutida va dentro del hueco, al ras del frente, con unos milímetros de luz alrededor: se ve muy limpia pero pide cortes y ajuste precisos. Cada tipo usa su bisagra.',
      'An overlay door sits in front of the unit and covers the side panel edges: the easiest to adjust and the most common. Between two neighbouring doors, each covers half the divider. An inset door sits inside the opening, flush with the front, with a few millimeters of gap all round: very neat, but it needs precise cutting and adjustment. Each type uses its own hinge.',
    ],
  },
  bisagra: {
    term: ['Bisagra de cazoleta', 'Concealed cup hinge'],
    short: [
      'Bisagra oculta: una cazoleta de 35 mm va en un agujero de la puerta y una base se atornilla al costado.',
      'A hidden hinge: a 35 mm cup sits in a hole in the door and a mounting plate is screwed to the side.',
    ],
    long: [
      'La bisagra de cazoleta va escondida: su cazoleta entra en un agujero de 35 mm de diámetro y 12 mm de profundidad hecho en la puerta con una broca Forstner, con el centro a 22 mm del borde. La base se atornilla al lateral. Tiene tornillos para regular la puerta en alto, ancho y profundidad. Hay tres modelos: recta (superpuesta), semiacodada (dos puertas sobre un mismo divisor) y acodada (embutida).',
      'The cup hinge is hidden: its cup fits a 35 mm diameter, 12 mm deep hole drilled in the door with a Forstner bit, its center 22 mm from the edge. The mounting plate is screwed to the side panel. It has screws to adjust the door in height, width and depth. There are three models: full overlay, half overlay (two doors on one divider) and inset.',
    ],
  },
  'puerta-corrediza': {
    term: ['Puerta corrediza', 'Sliding door'],
    short: [
      'Hojas que se deslizan por rieles arriba y abajo. No necesitan lugar para abrir, pero ocupan profundidad.',
      'Door panels that slide along top and bottom tracks. They need no room to open, but they take up depth.',
    ],
    long: [
      'Las puertas corredizas corren sobre rieles atornillados arriba y abajo, en dos carriles: una hoja pasa por delante de la otra y se solapan unos centímetros. Son ideales donde no hay lugar para abrir una puerta, pero los rieles ocupan unos 50 mm de profundidad (los estantes van más atrás) y solo se ve una parte del interior por vez.',
      'Sliding doors run on tracks screwed at the top and bottom, in two lanes: one panel passes in front of the other and they overlap a few centimeters. Ideal where there is no room to swing a door open, but the tracks take about 50 mm of depth (shelves sit farther back) and you only see part of the inside at a time.',
    ],
  },
  corredera: {
    term: ['Correderas de cajón', 'Drawer slides'],
    short: [
      'Guías metálicas a cada lado del cajón. Telescópicas: abren del todo; con cierre suave: frenan solas; de rodillos: más económicas.',
      'Metal runners on each side of a drawer. Full-extension: open all the way; soft-close: brake by themselves; roller: cheaper.',
    ],
    long: [
      'Las correderas son las guías sobre las que corre el cajón. Se venden por largo (de 250 a 600 mm) y ocupan unos 13 mm por lado, por eso la caja del cajón es 26 mm más angosta que el hueco. Las telescópicas de bolas abren del todo y aguantan más peso; las de cierre suave frenan solas al final; las de rodillos son más baratas, se montan en el canto de abajo de la caja y no abren del todo.',
      'Slides are the runners the drawer moves on. They are sold by length (250 to 600 mm) and take about 13 mm per side, so the drawer box is 26 mm narrower than the opening. Ball-bearing full-extension slides open all the way and carry more weight; soft-close ones brake by themselves at the end; roller slides are cheaper, mount on the bottom edge of the box and do not open fully.',
    ],
  },
  'ranura-cajon': {
    term: ['Fondo del cajón en ranura', 'Drawer bottom in a groove'],
    short: [
      'El fondo del cajón entra en una canaleta de los cuatro lados de la caja, en vez de clavarse abajo.',
      'The drawer bottom slides into a channel on all four sides of the box instead of being nailed underneath.',
    ],
    long: [
      'El fondo del cajón puede ir clavado abajo de la caja (lo más simple) o metido en una ranura de unos 4 × 8 mm hecha en laterales, frente y contrafrente, a 12 mm del canto de abajo. En ranura queda más firme y limpio, y no se ven clavos. El fondo se corta del tamaño de la caja por dentro más 7 mm de cada lado, y se mete antes de cerrar el cuarto lado.',
      'The drawer bottom can be nailed under the box (simplest) or slid into a roughly 4 × 8 mm groove cut in the sides, front and back, 12 mm above the bottom edge. In a groove it is stronger and neater, with no visible nails. The bottom is cut to the inner box size plus 7 mm on each side, and goes in before closing the fourth side.',
    ],
  },
  'frente-cajon': {
    term: ['Frente de cajón superpuesto o embutido', 'Overlay or inset drawer front'],
    short: [
      'Embutido: va dentro del hueco con 3 mm de luz. Superpuesto: tapa los cantos del mueble, como una puerta superpuesta.',
      'Inset: sits inside the opening with a 3 mm gap. Overlay: covers the unit edges, like an overlay door.',
    ],
    long: [
      'El frente es la tapa visible del cajón; se atornilla desde adentro de la caja. Un frente embutido va dentro del hueco con 3 mm de luz alrededor. Uno superpuesto va por delante y tapa los cantos de laterales, piso y estantes; es más fácil de alinear (con separadores de 3 mm entre frentes) y deja la caja un poco más larga. Detrás de una puerta, los frentes siempre van embutidos.',
      'The front is the visible face of the drawer; it is screwed on from inside the box. An inset front sits inside the opening with a 3 mm gap all round. An overlay front sits in front and covers the edges of the sides, bottom and shelves; it is easier to line up (with 3 mm spacers between fronts) and allows a slightly longer box. Behind a door, fronts are always inset.',
    ],
  },
  'tope-zapatero': {
    term: ['Tope de zapatero', 'Shoe stop'],
    short: [
      'Listón adelante del estante inclinado del zapatero, para que los zapatos no se resbalen.',
      'A strip at the front of a slanted shoe shelf so shoes do not slide off.',
    ],
    long: [
      'En un zapatero inclinado los estantes van a 15° para que los zapatos se vean de frente. El tope es un listón de unos 50 mm atornillado al canto de adelante del estante: frena el taco de los zapatos y tapa el canto del estante. Así entra más calzado a la vista que en estantes planos.',
      'On a slanted shoe rack the shelves sit at 15° so shoes are seen from the front. The stop is a strip about 50 mm high screwed to the front edge of the shelf: it catches the heels and covers the shelf edge. This shows more shoes than flat shelves.',
    ],
  },
  veta: {
    term: ['Veta', 'Grain'],
    short: [
      'El dibujo de la madera en la melamina. Si el color tiene veta, las piezas no se pueden girar en el tablero.',
      'The wood pattern printed on the melamine. If the color has grain, pieces cannot be rotated on the board.',
    ],
    long: [
      'Los colores que imitan madera tienen veta: un dibujo que corre a lo largo del tablero. Para que el mueble se vea bien, la veta de laterales y puertas va vertical y la de estantes, horizontal; por eso esas piezas no se pueden girar al acomodarlas en el tablero y a veces hace falta un tablero más. Los colores lisos no tienen veta.',
      'Wood-look colors have grain: a pattern that runs along the board. For the unit to look right, the grain runs vertically on sides and doors and horizontally on shelves, so those pieces cannot be rotated when laid out on the board, which sometimes takes an extra board. Plain colors have no grain.',
    ],
  },
  kerf: {
    term: ['Espesor de sierra', 'Saw kerf'],
    short: [
      'Lo que se pierde en cada corte por el ancho de la hoja de sierra: unos 3 a 4 mm.',
      'What each cut removes because of the saw blade width: about 3 to 4 mm.',
    ],
    long: [
      'La hoja de la sierra tiene espesor y convierte en aserrín una franja del tablero en cada corte: unos 3 a 4 mm en las seccionadoras de los centros de corte. La app deja ese espacio entre pieza y pieza al acomodar el despiece, así las medidas que pides son exactas.',
      'The saw blade has a thickness and turns a strip of board into sawdust on every cut: about 3 to 4 mm on the panel saws of cutting services. The app leaves that space between pieces when laying out the cut list, so the sizes you order come out exact.',
    ],
  },
  refilado: {
    term: ['Refilado', 'Edge trim'],
    short: [
      'Lo que se descarta en cada borde del tablero para dejarlo recto y sin golpes: unos 10 mm.',
      'What is trimmed off each board edge to leave it straight and undamaged: about 10 mm.',
    ],
    long: [
      'Los bordes de un tablero suelen venir golpeados o no del todo rectos. Antes de cortar las piezas, el centro de corte refila: corta una franja de unos 10 mm en cada borde. Por eso el espacio útil de un tablero de 2600 × 1830 es de unos 2580 × 1810 mm.',
      'Board edges often come dented or not quite straight. Before cutting the pieces, the cutting service trims a strip of about 10 mm off each edge. That is why the usable area of a 2600 × 1830 board is about 2580 × 1810 mm.',
    ],
  },
  tapacanto: {
    term: ['Tapacanto', 'Edge banding'],
    short: [
      'Cinta del mismo color que se pega en los cantos a la vista para taparlos y protegerlos.',
      'A matching strip glued onto the visible edges to cover and protect them.',
    ],
    long: [
      'Al cortar la melamina, el canto queda con el aglomerado a la vista. El tapacanto es una cinta de PVC del mismo color (de 0,45 o 2 mm) que se pega en los cantos que se ven: frentes de estantes, laterales, puertas. En los centros de corte lo pegan con máquina; en casa se puede usar tapacanto con cola y una plancha. La app indica qué cantos de cada pieza lo llevan.',
      'Cutting melamine leaves the particleboard core showing on the edge. Edge banding is a matching PVC strip (0.45 or 2 mm) glued onto the visible edges: shelf fronts, side panels, doors. Cutting services apply it by machine; at home you can use pre-glued banding and an iron. The app shows which edges of each piece need it.',
    ],
  },
  holgura: {
    term: ['Holgura', 'Clearance'],
    short: [
      'Un pequeño espacio libre que se deja para que una pieza entre sin forzar: estantes móviles, empotrados, puertas.',
      'A small free gap left so a piece fits without forcing: adjustable shelves, built-ins, doors.',
    ],
    long: [
      'La holgura es el espacio libre que se deja a propósito para que las cosas entren y se muevan. Un estante móvil se corta 2 mm más corto que el hueco; un mueble empotrado se hace unos milímetros más chico que el nicho (las paredes nunca están rectas); las puertas llevan 3 mm de luz entre ellas.',
      'Clearance is the free space left on purpose so things fit and move. An adjustable shelf is cut 2 mm shorter than the opening; a built-in unit is made a few millimeters smaller than the alcove (walls are never straight); doors have a 3 mm gap between them.',
    ],
  },
  nicho: {
    term: ['Nicho o empotrado', 'Alcove or built-in'],
    short: [
      'Mueble hecho a medida para un hueco de la pared: se cargan las medidas del hueco y se descuentan holguras.',
      'A unit made to fit a wall alcove: enter the alcove size and the clearances are subtracted.',
    ],
    long: [
      'Un mueble empotrado se hace para un hueco de la pared (un nicho). Mide el hueco en tres alturas y tres profundidades y usa la medida más chica: las paredes casi nunca están a escuadra. La app descuenta una holgura a cada lado, arriba y atrás, y avisa si el mueble ya armado no se puede levantar dentro del hueco (en ese caso se arma de pie, en el lugar).',
      'A built-in unit is made for an alcove in the wall. Measure the alcove at three heights and three depths and use the smallest size: walls are almost never square. The app subtracts a clearance at each side, the top and the back, and warns you if the assembled unit cannot be stood up inside the alcove (then you assemble it upright, in place).',
    ],
  },
};

export interface GlossaryEntry {
  key: GlossaryKey;
  term: string;
  short: string;
  long: string;
}

export function isGlossaryKey(value: unknown): value is GlossaryKey {
  return typeof value === 'string' && (GLOSSARY_KEYS as readonly string[]).includes(value);
}

/** Un término en el idioma activo. */
export function glossaryEntry(key: GlossaryKey): GlossaryEntry {
  const s = SOURCES[key];
  return { key, term: tr(...s.term), short: tr(...s.short), long: tr(...s.long) };
}

/** Todos los términos en el idioma activo, en orden. */
export function glossary(): GlossaryEntry[] {
  return GLOSSARY_KEYS.map(glossaryEntry);
}

/** Sin tildes ni mayúsculas, para buscar. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Términos que contienen todas las palabras buscadas (en el término o en sus explicaciones). */
export function searchGlossary(query: string): GlossaryEntry[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const all = glossary();
  if (!words.length) return all;
  return all.filter((e) => {
    const hay = fold(`${e.term} ${e.short} ${e.long}`);
    return words.every((w) => hay.includes(w));
  });
}

/** Textos en los dos idiomas, para los tests. */
export function glossarySources(): Record<GlossaryKey, Source> {
  return SOURCES;
}
