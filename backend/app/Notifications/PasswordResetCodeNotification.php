<?php

namespace App\Notifications;

use App\Notifications\Concerns\HasMailBranding;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PasswordResetCodeNotification extends Notification {
    use HasMailBranding;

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
        $branding = $this->mailBranding();

        return (new MailMessage)
            ->subject(__('auth.reset_email_subject') . ' — ' . $branding['collaName'])
            ->view(['emails.password-reset', 'emails.password-reset-text'], [
                ...$branding,
                'code' => $this->code,
                'expireMinutes' => $this->expireMinutes,
            ]);
    }
}
