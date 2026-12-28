import {Component, Inject, LOCALE_ID, OnInit} from '@angular/core';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css']
})
export class HeaderComponent implements OnInit {

  // Роки для меню рахуються при відкритті сторінки.
  // Заходи - за поточний рік, звіт про роботу - за попередній,
  // тому й файл зветься NTB_ZVIT_<попередній рік>.pdf.
  // Рік звіту про роботу. Не рахується з годинника навмисно: файл звіту
  // не встигають підготувати до 1 січня, і посилання було б порожнім.
  // Коли кладете новий звіт, поміняйте тут одне число - підпис у меню
  // і саме посилання на NTB_ZVIT_<рік>.pdf зміняться разом.
  readonly reportYear: number = 2025;
  readonly currentYear: number = new Date().getFullYear();
  resource;
    languages = [
        { code: 'ua', label: 'UA' },
        { code: 'en', label: 'EN' },
        { code: 'ru', label: 'RU' }
    ];
  constructor(@Inject(LOCALE_ID) protected localeId: string) { }

  ngOnInit() {

  }

}
