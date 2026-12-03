import React from 'react';
import { TaskStatus } from '../types';

export const TaskStatusBadge: React.FC<{ status: TaskStatus }> = ({ status }) => {
  if (status === 'overdue') {
    return (
      <span
        role="status"
        className="self-start sm:self-center inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-md shrink-0 whitespace-nowrap"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-light-error dark:bg-dark-error" aria-hidden="true" />
        <span>Overdue</span>
      </span>
    );
  }
  if (status === 'completed') {
    return (
      <span
        role="status"
        className="self-start sm:self-center inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md shrink-0 whitespace-nowrap"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
        <span>Completed</span>
      </span>
    );
  }
  return (
    <span
      role="status"
      className="self-start sm:self-center inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-md shrink-0 whitespace-nowrap"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-warning" aria-hidden="true" />
      <span>In progress</span>
    </span>
  );
};
