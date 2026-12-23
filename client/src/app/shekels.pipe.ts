import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'shekels' })
export class ShekelsPipe implements PipeTransform {
  transform(agorot: number | null): string {
    return agorot === null ? '—' : `${(agorot / 100).toLocaleString('en-US')} ₪`;
  }
}
