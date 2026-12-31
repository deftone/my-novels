/** Ein Fehler, dessen Text so angezeigt werden darf. Er enthält nie Geheimwort, Code, Schlüssel oder Inhalte. */
export class VerstaendlicherFehler extends Error {
  override name = 'VerstaendlicherFehler'
}
