using Microsoft.AspNetCore.Identity;
using Sms.Web.Models;

namespace Sms.Web.Data.Seed;

public sealed class InitialIdentitySeeder(
    RoleManager<IdentityRole> roleManager,
    UserManager<ApplicationUser> userManager)
{
    private static readonly string[] Roles = ["Admin", "Doctor", "Student"];

    public async Task SeedAsync()
    {
        foreach (var role in Roles)
        {
            if (await roleManager.RoleExistsAsync(role))
            {
                continue;
            }

            var roleResult = await roleManager.CreateAsync(new IdentityRole(role));
            EnsureSucceeded(roleResult, $"Could not create the '{role}' role.");
        }

        var admin = await userManager.FindByEmailAsync("admin@sms.local");
        if (admin is null)
        {
            admin = new ApplicationUser
            {
                UserName = "admin@sms.local",
                Email = "admin@sms.local",
                FullName = "System Administrator"
            };

            var userResult = await userManager.CreateAsync(admin, "Admin@123");
            EnsureSucceeded(userResult, "Could not create the initial Admin account.");
        }

        if (!await userManager.IsInRoleAsync(admin, "Admin"))
        {
            var assignmentResult = await userManager.AddToRoleAsync(admin, "Admin");
            EnsureSucceeded(assignmentResult, "Could not assign the initial Admin role.");
        }
    }

    private static void EnsureSucceeded(IdentityResult result, string message)
    {
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(
                $"{message} {string.Join("; ", result.Errors.Select(error => error.Description))}");
        }
    }
}
