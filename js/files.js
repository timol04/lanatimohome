/* ============================================================
   LanaTimoHome – files.js
   Alle Bibliotheken und App-Skripte in Ladereihenfolge
   (config → core → widgets → dashboard → main).
   Genutzt von sw.js (Offline-Cache) und lanatimo-panel.js (Home Assistant).
   index.html lädt dieselben Dateien als <script>-Tags: dort mitpflegen.
   ============================================================ */

self.LTH_LIBS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.min.js',
  'https://unpkg.com/lucide@1.48.0',
  'https://cdn.jsdelivr.net/npm/sortablejs@1.15.7/Sortable.min.js'
];

self.LTH_FILES = [
  'js/config.js',
  'js/core.js',
  'js/widgets/shopping.js',
  'js/widgets/todo.js',
  'js/widgets/info.js',
  'js/widgets/countdowns.js',
  'js/widgets/notes.js',
  'js/widgets/food.js',
  'js/widgets/recipes.js',
  'js/widgets/chores.js',
  'js/widgets/packages.js',
  'js/widgets/wishlist.js',
  'js/widgets/budget.js',
  'js/trash-calendar.js',
  'js/widgets/trash.js',
  'js/edit.js',
  'js/dashboard.js',
  'js/screensaver.js',
  'js/main.js'
];
