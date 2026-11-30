import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { Role } from '../models/auth.models';

export const authGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const user = authService.currentUser();

  if (!user) {
    return router.createUrlTree(['/login']);
  }

  const expectedRole = route.data['role'] as Role | undefined;
  if (expectedRole && user.role !== expectedRole) {
    return router.createUrlTree([authService.getDashboardRoute(user.role)]);
  }

  return true;
};
