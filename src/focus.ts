/** Champ de choix des fichiers : le focus y revient quand la liste se vide. */
export const fileInputId = 'file-input';

/** Titre de la liste : le focus y passe quand le bouton qui l'avait disparaît. */
export const listTitleId = 'list-title';

/** À appeler avant de faire disparaître l'élément qui a le focus : sinon, il retombe sur la page entière. */
export function moveFocus(id: string) {
  document.getElementById(id)?.focus();
}
