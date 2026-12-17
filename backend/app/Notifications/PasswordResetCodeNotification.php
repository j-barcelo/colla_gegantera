<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PasswordResetCodeNotification extends Notification {
    public function __construct(
        public string $code,
        public int $expireMinutes,
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array {
        return ['mail'];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage {
        return (new MailMessage)
            ->subject(__('auth.reset_email_subject'))
            ->line(__('auth.reset_email_line'))
            ->line("**{$this->code}**")
            ->line(__('auth.reset_email_expire', ['minutes' => $this->expireMinutes]))
            ->line(__('auth.reset_email_ignore'));
    }
}
