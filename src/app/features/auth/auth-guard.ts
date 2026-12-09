import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { AuthService } from './auth-service';

export const authGuard: CanActivateChildFn = () =>
  !!inject(AuthService).sessao() || inject(Router).createUrlTree(['/login']);
