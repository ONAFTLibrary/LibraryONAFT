import { Component, OnInit } from '@angular/core';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.css']
})
export class FooterComponent implements OnInit {

  // Рік у знаку авторського права береться з годинника, щоб не правити вручну.
  readonly currentYear: number = new Date().getFullYear();

  constructor() { }

  ngOnInit() {
  }

}
