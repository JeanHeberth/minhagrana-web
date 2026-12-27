import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { IndicadorRestauracao } from './core/carregamento/indicador-restauracao';

@Component({
  imports: [RouterOutlet, IndicadorRestauracao],
  selector: 'app-root',
  template: '<router-outlet /><app-indicador-restauracao />',
})
export class App {}
