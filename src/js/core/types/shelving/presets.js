// Пресети стелажа: поля проєкту без version/type. Назва — у словнику: preset.shelving.<ключ>
export const PRESETS = {
  open: {
    data: {
      W: 1200,
      H: 1800,
      D: 350,
      plinth: 100,
      sections: [
        { width: 'auto', zones: [{ type: 'shelves', count: 3, height: 'auto' }] },
        { width: 'auto', zones: [{ type: 'shelves', count: 3, height: 'auto' }] },
        { width: 'auto', zones: [{ type: 'shelves', count: 3, height: 'auto' }] },
      ],
    },
  },
  books: {
    data: {
      W: 800,
      H: 2000,
      D: 300,
      plinth: 100,
      sections: [
        { width: 'auto', zones: [{ type: 'shelves', count: 4, height: 'auto' }] },
        { width: 'auto', zones: [{ type: 'shelves', count: 4, height: 'auto' }] },
      ],
    },
  },
  drawers: {
    data: {
      W: 1200,
      H: 1500,
      D: 400,
      plinth: 100,
      sections: [
        {
          width: 'auto',
          zones: [
            { type: 'shelves', count: 1, height: 'auto' },
            { type: 'drawers', count: 2, height: 400 },
          ],
        },
        {
          width: 'auto',
          zones: [
            { type: 'shelves', count: 1, height: 'auto' },
            { type: 'drawers', count: 2, height: 400 },
          ],
        },
      ],
    },
  },
};
