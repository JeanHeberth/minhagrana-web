import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth-service';

export const authGuard: CanActivateChildFn = () => {
  const auth = inject(AuthService);
  if (auth.sessao()) return true;

  const router = inject(Router);
  return auth.restaurar().pipe(map(() => !!auth.sessao() || router.createUrlTree(['/login'])));
};
