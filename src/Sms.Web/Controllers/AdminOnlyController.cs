using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Sms.Web.Controllers;

[Authorize(Roles = "Admin")]
public sealed class AdminOnlyController : Controller
{
    public IActionResult Index()
    {
        return Ok("Admin access granted.");
    }
}
