import './styles.css'
import { mountPet } from './pet'
import { mountSettings } from './settings'
import { mountTreat } from './treat'

const root = document.getElementById('app')
const view = window.location.hash.replace('#', '') || 'settings'

if (root) {
  document.body.dataset.view = view
  if (view === 'pet') {
    mountPet(root)
  } else if (view === 'treat') {
    mountTreat(root)
  } else {
    mountSettings(root)
  }
}
