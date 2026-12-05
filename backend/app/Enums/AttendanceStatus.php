<?php

namespace App\Enums;

enum AttendanceStatus: string {
    case Pending = 'pending';
    case Confirmed = 'confirmed';
    case Declined = 'declined';
}
