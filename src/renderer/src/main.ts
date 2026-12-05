import './styles.css'
import { mountPet } from './pet'
import { mountSettings } from './settings'
import { mountGame } from './game'

const root = document.getElementById('app')
const view = window.location.hash.replace('#', '') || 'settings'

if (root) {
  document.body.dataset.view = view
  if (view === 'pet') {
    mountPet(root)
  } else if (view === 'game') {
    mountGame(root)
  } else {
    mountSettings(root)
  }
}
